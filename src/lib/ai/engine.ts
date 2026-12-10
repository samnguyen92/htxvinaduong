import "server-only";
import { and, asc, cosineDistance, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Bot } from "@/db/schema";
import { requireOpenRouterConfig } from "./config";
import { chatCompletion, embedOne, type ChatMessage } from "./openrouter";
import { extractHandoff, HANDOFF_INSTRUCTION } from "./analyze";
import { recordUsage } from "./usage";
import { resolveLang, type Lang } from "@/lib/lang";

/**
 * Ngưỡng độ tương đồng (cosine similarity, 0–1), đo thực tế với text-embedding-3-small + tiếng Việt:
 * câu cùng ý nhưng diễn đạt khác ≈ 0.40, câu không liên quan ≈ 0.25–0.32.
 * Ngưỡng để thấp; model trả lời sẽ tự đánh giá cặp mẫu có thật sự cùng ý hay không.
 */
const QA_MIN_SCORE = 0.35;
const CHUNK_MIN_SCORE = 0.25;
const HISTORY_LIMIT = 12;

export type Source =
  | { type: "qa"; id: string; question: string; score: number }
  | { type: "chunk"; id: string; documentId: string; title: string; excerpt: string; score: number };

export type BotReply = {
  content: string;
  sources: Source[];
  model: string;
  tokensIn: number;
  tokensOut: number;
  costUsd: number | null;
  latencyMs: number;
  /** Model đề nghị chuyển hội thoại cho nhân viên. */
  handoff: boolean;
  /** Model báo không có thông tin để trả lời. */
  missingInfo: boolean;
  /** Ngôn ngữ bot đã trả lời. */
  lang: Lang;
};

async function retrieve(botId: string, queryVector: number[]) {
  const qaScore = sql<number>`1 - (${cosineDistance(schema.qaPairs.embedding, queryVector)})`;
  const chunkScore = sql<number>`1 - (${cosineDistance(schema.knowledgeChunks.embedding, queryVector)})`;

  const [qa, chunks] = await Promise.all([
    db
      .select({
        id: schema.qaPairs.id,
        question: schema.qaPairs.question,
        answer: schema.qaPairs.answer,
        score: qaScore,
      })
      .from(schema.qaPairs)
      .where(
        and(
          eq(schema.qaPairs.botId, botId),
          eq(schema.qaPairs.active, true),
          isNotNull(schema.qaPairs.embedding),
        ),
      )
      .orderBy(desc(qaScore))
      .limit(4),
    db
      .select({
        id: schema.knowledgeChunks.id,
        documentId: schema.knowledgeChunks.documentId,
        content: schema.knowledgeChunks.content,
        title: schema.knowledgeDocuments.title,
        score: chunkScore,
      })
      .from(schema.knowledgeChunks)
      .innerJoin(
        schema.knowledgeDocuments,
        eq(schema.knowledgeChunks.documentId, schema.knowledgeDocuments.id),
      )
      .where(and(eq(schema.knowledgeChunks.botId, botId), isNotNull(schema.knowledgeChunks.embedding)))
      .orderBy(desc(chunkScore))
      .limit(5),
  ]);

  return {
    qa: qa.filter((q) => Number(q.score) >= QA_MIN_SCORE),
    chunks: chunks.filter((c) => Number(c.score) >= CHUNK_MIN_SCORE),
  };
}

/** Chỉ dẫn ngôn ngữ, đặt cuối prompt để ưu tiên hơn câu "luôn trả lời tiếng Việt" admin có thể đã viết. */
const LANG_INSTRUCTION: Record<Lang, string> = {
  vi: "# NGÔN NGỮ\nTrả lời bằng tiếng Việt.",
  en: `# NGÔN NGỮ (QUAN TRỌNG NHẤT)
Khách đang nhắn bằng tiếng Anh. Trả lời HOÀN TOÀN bằng tiếng Anh tự nhiên, lịch sự — điều này thay cho mọi yêu cầu "trả lời bằng tiếng Việt" ở trên.
- Dịch thông tin trong tài liệu và câu trả lời mẫu sang tiếng Anh; giữ nguyên con số, giá (ghi kèm "VND"), số điện thoại, địa chỉ và tên riêng.
- Không dùng cách xưng hô tiếng Việt (anh/chị/em, dạ, ạ).
- Nếu khách chuyển sang tiếng Việt thì trả lời lại bằng tiếng Việt.`,
};

function buildSystemPrompt(
  bot: Bot,
  qa: { question: string; answer: string }[],
  chunks: { title: string; content: string }[],
  lang: Lang,
) {
  const parts = [bot.systemPrompt.trim()];

  if (qa.length) {
    parts.push(
      [
        "# CÂU TRẢ LỜI MẪU (đã được nhân viên duyệt — ƯU TIÊN CAO NHẤT)",
        "Các câu mẫu dưới đây được tìm theo độ gần nghĩa nên có thể có câu không liên quan, hãy bỏ qua chúng. Nếu câu hỏi của khách có cùng ý với một câu mẫu (kể cả khi diễn đạt khác, ví dụ \"cuối tuần\" ~ \"chủ nhật\"), hãy trả lời theo đúng nội dung câu trả lời mẫu (được phép diễn đạt lại cho tự nhiên, nhưng KHÔNG thay đổi thông tin như giá, thủ tục, giờ giấc, số điện thoại).",
        ...qa.map((q, i) => `[Mẫu ${i + 1}]\nKhách hỏi: ${q.question}\nTrả lời: ${q.answer}`),
      ].join("\n\n"),
    );
  }

  if (chunks.length) {
    parts.push(
      [
        "# TÀI LIỆU THAM KHẢO",
        "Dùng thông tin trong các đoạn dưới đây để trả lời. Nếu tài liệu mâu thuẫn với câu trả lời mẫu, ưu tiên câu trả lời mẫu.",
        ...chunks.map((c, i) => `[Tài liệu ${i + 1} — ${c.title}]\n${c.content}`),
      ].join("\n\n"),
    );
  }

  if (!qa.length && !chunks.length) {
    parts.push(
      "# LƯU Ý\nKhông tìm thấy tài liệu hay câu trả lời mẫu liên quan đến câu hỏi này. Chỉ trả lời những điều chung chung chắc chắn đúng; với giá cả, chính sách, thủ tục cụ thể hãy xin số điện thoại để nhân viên tư vấn liên hệ.",
    );
  }

  parts.push(HANDOFF_INSTRUCTION);

  parts.push(
    "# ĐỊNH DẠNG\nĐây là tin nhắn chat (Zalo/Messenger): trả lời ngắn gọn, thân thiện, tối đa khoảng 5–6 câu. Không dùng markdown (không dùng **, #, bảng). Có thể xuống dòng và dùng gạch đầu dòng đơn giản (-).",
  );

  parts.push(LANG_INSTRUCTION[lang]);

  return parts.join("\n\n---\n\n");
}

/**
 * Sinh câu trả lời cho tin nhắn mới nhất của hội thoại.
 * Lịch sử lấy từ DB (đã bao gồm tin nhắn khách vừa gửi).
 */
export async function generateReply(
  bot: Bot,
  conversationId: string,
  opts?: {
    beforeMessageId?: string;
    /** Gợi ý ngôn ngữ khi tin nhắn của khách chưa rõ (ví dụ khách mở chat từ website tiếng Anh). */
    langHint?: Lang;
  },
): Promise<BotReply> {
  const started = Date.now();
  const cfg = await requireOpenRouterConfig();

  let history = await db
    .select({ id: schema.messages.id, role: schema.messages.role, content: schema.messages.content })
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, conversationId))
    .orderBy(asc(schema.messages.createdAt));

  // Khi "Thử lại" một câu trả lời: chỉ dùng lịch sử trước tin nhắn đó.
  if (opts?.beforeMessageId) {
    const idx = history.findIndex((m) => m.id === opts.beforeMessageId);
    if (idx >= 0) history = history.slice(0, idx);
  }
  history = history.filter((m) => m.role !== "system").slice(-HISTORY_LIMIT);

  const lastUser = [...history].reverse().find((m) => m.role === "user");
  if (!lastUser) throw new Error("Không có tin nhắn của khách để trả lời");

  // Mặc định tiếng Việt; chỉ trả lời tiếng Anh khi khách viết tiếng Anh (xét tin gần nhất có thể nhận ra ngôn ngữ).
  const lang = resolveLang(
    history
      .filter((m) => m.role === "user")
      .reverse()
      .map((m) => m.content),
    opts?.langHint,
  );

  // Truy vấn tìm kiếm: tin nhắn mới nhất + một ít ngữ cảnh trước đó để hiểu câu hỏi ngắn kiểu "còn xe 7 chỗ không?".
  const recentUserText = history
    .filter((m) => m.role === "user")
    .slice(-3)
    .map((m) => m.content)
    .join("\n");
  const queryVector = await embedOne(cfg.apiKey, cfg.embeddingModel, recentUserText);
  const { qa, chunks } = await retrieve(bot.id, queryVector);

  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(bot, qa, chunks, lang) },
    ...history.map(
      (m): ChatMessage => ({ role: m.role === "user" ? "user" : "assistant", content: m.content }),
    ),
  ];

  const result = await chatCompletion(cfg.apiKey, {
    model: bot.model,
    messages,
    temperature: bot.temperature,
    maxTokens: 800,
  });
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
    columns: { isTest: true },
  });
  await recordUsage("reply", result, { botId: bot.id, conversationId, isTest: conv?.isTest ?? false });

  const { content, handoff, missingInfo } = extractHandoff(result.content);
  return {
    content,
    handoff,
    missingInfo,
    lang,
    model: result.model,
    tokensIn: result.tokensIn,
    tokensOut: result.tokensOut,
    costUsd: result.costUsd,
    latencyMs: Date.now() - started,
    sources: [
      ...qa.map((q): Source => ({ type: "qa", id: q.id, question: q.question, score: Number(q.score) })),
      ...chunks.map(
        (c): Source => ({
          type: "chunk",
          id: c.id,
          documentId: c.documentId,
          title: c.title,
          excerpt: c.content.slice(0, 240),
          score: Number(c.score),
        }),
      ),
    ],
  };
}
