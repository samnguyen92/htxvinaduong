"use server";

import { revalidatePath } from "next/cache";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { requireOpenRouterConfig } from "@/lib/ai/config";
import { embed, chatCompletion, OpenRouterError } from "@/lib/ai/openrouter";
import { embedQaPair, qaEmbeddingText } from "@/lib/ai/knowledge";
import { recordUsage } from "@/lib/ai/usage";

export type ActionResult = { ok: true; message?: string; id?: string } | { ok: false; error: string };

const PairSchema = z.object({
  question: z.string().trim().min(3, "Câu hỏi quá ngắn").max(2000),
  answer: z.string().trim().min(2, "Câu trả lời quá ngắn").max(5000),
});

function revalidate() {
  revalidatePath("/train/qa");
  revalidatePath("/dashboard");
}

function indexWarning(ok: boolean) {
  return ok ? "" : " (chưa tạo được chỉ mục tìm kiếm: kiểm tra API key OpenRouter)";
}

export async function createQa(input: {
  question: string;
  answer: string;
  source?: "manual" | "correction";
  sourceMessageId?: string;
}): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = PairSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const bot = await getDefaultBot();

  const [row] = await db
    .insert(schema.qaPairs)
    .values({
      botId: bot.id,
      ...parsed.data,
      source: input.source ?? "manual",
      sourceMessageId: input.sourceMessageId,
      createdById: user.id,
    })
    .returning({ id: schema.qaPairs.id });
  await db.insert(schema.qaPairRevisions).values({
    qaPairId: row!.id,
    ...parsed.data,
    note: input.source === "correction" ? "Sửa từ câu trả lời của bot" : "Tạo mới",
    editedById: user.id,
  });
  const indexed = await embedQaPair(row!.id);
  revalidate();
  return { ok: true, id: row!.id, message: "Đã lưu cặp hỏi – đáp" + indexWarning(indexed) };
}

export async function updateQa(id: string, input: { question: string; answer: string }): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = PairSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const current = await db.query.qaPairs.findFirst({ where: eq(schema.qaPairs.id, id) });
  if (!current) return { ok: false, error: "Không tìm thấy cặp hỏi – đáp" };
  if (current.question === parsed.data.question && current.answer === parsed.data.answer) {
    return { ok: true, message: "Không có thay đổi" };
  }
  await db.update(schema.qaPairs).set(parsed.data).where(eq(schema.qaPairs.id, id));
  await db.insert(schema.qaPairRevisions).values({ qaPairId: id, ...parsed.data, note: "Chỉnh sửa", editedById: user.id });
  const indexed = await embedQaPair(id);
  revalidate();
  return { ok: true, message: "Đã cập nhật" + indexWarning(indexed) };
}

export async function setQaActive(id: string, active: boolean): Promise<ActionResult> {
  await requireUser();
  await db.update(schema.qaPairs).set({ active }).where(eq(schema.qaPairs.id, id));
  revalidate();
  return { ok: true, message: active ? "Bot sẽ dùng cặp này" : "Đã tắt, bot không dùng cặp này nữa" };
}

export async function deleteQa(id: string): Promise<ActionResult> {
  await requireUser();
  await db.delete(schema.qaPairs).where(eq(schema.qaPairs.id, id));
  revalidate();
  return { ok: true, message: "Đã xoá" };
}

export async function getRevisions(qaPairId: string) {
  await requireUser();
  const rows = await db
    .select({
      id: schema.qaPairRevisions.id,
      question: schema.qaPairRevisions.question,
      answer: schema.qaPairRevisions.answer,
      note: schema.qaPairRevisions.note,
      createdAt: schema.qaPairRevisions.createdAt,
      editor: schema.users.name,
    })
    .from(schema.qaPairRevisions)
    .leftJoin(schema.users, eq(schema.qaPairRevisions.editedById, schema.users.id))
    .where(eq(schema.qaPairRevisions.qaPairId, qaPairId))
    .orderBy(desc(schema.qaPairRevisions.createdAt));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function restoreRevision(revisionId: string): Promise<ActionResult> {
  await requireUser();
  const rev = await db.query.qaPairRevisions.findFirst({ where: eq(schema.qaPairRevisions.id, revisionId) });
  if (!rev) return { ok: false, error: "Không tìm thấy phiên bản" };
  const res = await updateQa(rev.qaPairId, { question: rev.question, answer: rev.answer });
  return res.ok ? { ok: true, message: "Đã khôi phục phiên bản cũ" } : res;
}

// ---------- Học từ ảnh chụp đoạn chat ----------

export type ExtractedPair = { question: string; answer: string };

const EXTRACT_PROMPT = `Bạn nhận được ảnh chụp màn hình các đoạn chat mẫu (Zalo/Messenger) giữa nhân viên của Hợp tác xã Vận tải VINADUONG và khách hàng.

Nhiệm vụ: trích xuất các cặp "khách hỏi – nhân viên trả lời" để dạy chatbot.

Quy tắc:
- Thường tin nhắn của nhân viên/HTX nằm bên PHẢI (bong bóng màu), của khách nằm bên TRÁI. Hãy dựa vào nội dung để xác định cho đúng.
- Viết lại câu hỏi thành dạng tổng quát mà khách khác cũng có thể hỏi (bỏ lời chào thừa, gộp các tin nhắn liên tiếp cùng ý).
- Giữ nguyên thông tin quan trọng trong câu trả lời: giá, thủ tục, giấy tờ, điều kiện, số hotline của HTX.
- XOÁ thông tin cá nhân của khách (tên, số điện thoại, biển số xe riêng của khách).
- Bỏ qua các câu chỉ chào hỏi/cảm ơn không có thông tin.
- Trả lời bằng tiếng Việt.

Chỉ trả về JSON đúng định dạng, không thêm chữ nào khác:
{"pairs":[{"question":"...","answer":"..."}]}`;

function parsePairs(raw: string): ExtractedPair[] {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return [];
  try {
    const data = JSON.parse(match[0]) as { pairs?: unknown };
    return z
      .array(z.object({ question: z.string(), answer: z.string() }))
      .parse(data.pairs ?? [])
      .map((p) => ({ question: p.question.trim(), answer: p.answer.trim() }))
      .filter((p) => p.question && p.answer);
  } catch {
    return [];
  }
}

export async function extractPairsFromImages(
  formData: FormData,
): Promise<{ ok: true; pairs: ExtractedPair[] } | { ok: false; error: string }> {
  await requireUser();
  const images = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  if (!images.length) return { ok: false, error: "Vui lòng chọn ảnh" };
  if (images.length > 6) return { ok: false, error: "Tối đa 6 ảnh mỗi lần" };
  if (images.some((f) => !f.type.startsWith("image/"))) return { ok: false, error: "Chỉ chấp nhận file ảnh" };

  const bot = await getDefaultBot();
  const model = bot.visionModel || bot.model;
  try {
    const cfg = await requireOpenRouterConfig();
    const content = [
      { type: "text" as const, text: EXTRACT_PROMPT },
      ...(await Promise.all(
        images.map(async (f) => ({
          type: "image_url" as const,
          image_url: { url: `data:${f.type};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}` },
        })),
      )),
    ];
    const res = await chatCompletion(cfg.apiKey, {
      model,
      messages: [{ role: "user", content }],
      temperature: 0.1,
      maxTokens: 4000,
    });
    await recordUsage("vision", res, { botId: bot.id, isTest: true });
    const pairs = parsePairs(res.content);
    if (!pairs.length) {
      return { ok: false, error: "Không tìm thấy cặp hỏi – đáp nào trong ảnh. Hãy thử ảnh rõ nét hơn." };
    }
    return { ok: true, pairs };
  } catch (e) {
    if (e instanceof OpenRouterError && /image|vision|modalit/i.test(e.message)) {
      return { ok: false, error: `Model "${model}" không đọc được ảnh. Chọn model đọc ảnh khác trong Cài đặt → AI & Model.` };
    }
    return { ok: false, error: e instanceof Error ? e.message : "Lỗi không xác định" };
  }
}

export async function saveImportedPairs(pairs: ExtractedPair[]): Promise<ActionResult> {
  const user = await requireUser();
  const valid = pairs.map((p) => PairSchema.safeParse(p)).filter((r) => r.success).map((r) => r.data!);
  if (!valid.length) return { ok: false, error: "Không có cặp hợp lệ để lưu" };
  const bot = await getDefaultBot();

  const rows = await db
    .insert(schema.qaPairs)
    .values(valid.map((p) => ({ botId: bot.id, ...p, source: "image_import" as const, createdById: user.id })))
    .returning({ id: schema.qaPairs.id, question: schema.qaPairs.question, answer: schema.qaPairs.answer });
  await db.insert(schema.qaPairRevisions).values(
    rows.map((r) => ({ qaPairId: r.id, question: r.question, answer: r.answer, note: "Tách từ ảnh chụp", editedById: user.id })),
  );

  let indexed = true;
  try {
    const cfg = await requireOpenRouterConfig();
    const vectors = await embed(cfg.apiKey, cfg.embeddingModel, rows.map((r) => qaEmbeddingText(r.question, r.answer)));
    for (let i = 0; i < rows.length; i++) {
      await db.update(schema.qaPairs).set({ embedding: vectors[i] }).where(eq(schema.qaPairs.id, rows[i]!.id));
    }
  } catch {
    indexed = false;
  }
  revalidate();
  return { ok: true, message: `Đã lưu ${rows.length} cặp hỏi – đáp` + indexWarning(indexed) };
}
