import "server-only";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getOpenRouterConfig } from "./config";
import { chatCompletion } from "./openrouter";
import { recordUsage } from "./usage";
import { referrerFromContact } from "@/lib/members";

// ---------- Chuyển cho nhân viên ----------

/** Dấu hiệu model chèn vào cuối câu trả lời khi cần người thật xử lý. */
export const HANDOFF_MARKER = "[CHUYEN_NHAN_VIEN]";

/** Khách chủ động đòi gặp người thật. */
const ASK_HUMAN =
  /(gặp|nói chuyện|nc|kết nối|chuyển|cho (em|tôi|mình|anh|chị) xin|gọi)\s.{0,20}(nhân viên|người thật|tư vấn viên|admin|quản lý|người phụ trách)|nhân viên ơi|có ai (ở )?đó không|không muốn (nói chuyện|chat) với (bot|máy)/i;

/** Khách nhắn tiếng Anh đòi gặp người thật ("talk to a human", "real person", "live agent"...). */
const ASK_HUMAN_EN =
  /\b(talk|speak|chat|connect|transfer|put)\b.{0,20}\b(human|person|agent|staff|representative|someone|somebody|operator|manager)\b|\b(real|actual|live) (person|human|agent)\b|\bnot (talk|speak|chat)(ing)? (to|with) (a )?(bot|robot|machine)\b|\b(is|anybody|anyone) (there|here)\s*\?|\bis there (anyone|anybody) (there|here|available|online)\b/i;

export function customerAsksForHuman(text: string) {
  return ASK_HUMAN.test(text) || ASK_HUMAN_EN.test(text);
}

/** Tách dấu hiệu chuyển nhân viên khỏi câu trả lời của model. */
/** Dấu hiệu model chèn khi không có thông tin để trả lời câu hỏi của khách (gợi ý dạy thêm). */
export const MISSING_INFO_MARKER = "[THIEU_THONG_TIN]";

/** Tách các dấu hiệu nội bộ khỏi câu trả lời của model. */
export function extractHandoff(content: string): { content: string; handoff: boolean; missingInfo: boolean } {
  const handoff = content.includes(HANDOFF_MARKER);
  const missingInfo = content.includes(MISSING_INFO_MARKER);
  const clean = content.split(HANDOFF_MARKER).join("").split(MISSING_INFO_MARKER).join("").trim();
  return { content: clean, handoff, missingInfo };
}

export const HANDOFF_INSTRUCTION = `# THIẾU THÔNG TIN
Nếu tài liệu và câu trả lời mẫu KHÔNG có thông tin để trả lời câu hỏi chính của khách, thêm đúng chuỗi ${MISSING_INFO_MARKER} vào CUỐI câu trả lời (khách không nhìn thấy chuỗi này). Không thêm khi chỉ là chào hỏi.

# CHUYỂN CHO NHÂN VIÊN
Thêm đúng chuỗi ${HANDOFF_MARKER} vào CUỐI câu trả lời (khách không nhìn thấy chuỗi này) khi:
- Khách phàn nàn, bức xúc, khiếu nại hoặc báo sự cố (tai nạn, hỏng xe, tranh chấp tiền).
- Khách đã sẵn sàng chốt (muốn ký hợp đồng, đặt cọc, hẹn xem xe) và đã để lại số điện thoại.
- Khách hỏi lại nhiều lần mà bạn không có thông tin để trả lời.
Khi đó câu trả lời nên báo cho khách biết nhân viên sẽ liên hệ sớm.`;

// ---------- Phân loại khách & trích khách tiềm năng ----------

const AnalysisSchema = z.object({
  intent: z.enum(["driver_rent", "owner_join", "company_rent", "other", "unknown"]).catch("unknown"),
  name: z.string().nullish(),
  phone: z.string().nullish(),
  details: z.record(z.string(), z.unknown()).nullish(),
  summary: z.string().nullish(),
});

const ANALYZE_PROMPT = `Bạn phân tích đoạn chat giữa khách và HTX Vận tải Vinaduong (cho thuê xe, nhận xe vào hợp tác xã, làm phù hiệu, đăng ký Grab, hỗ trợ vay mua xe, bảo hiểm, tập huấn tài xế, bán dầu nhớt / phụ kiện / thiết bị định vị).
Xác định:
- intent: "driver_rent" (tài xế/cá nhân muốn thuê xe để chạy dịch vụ hoặc tự lái), "owner_join" (chủ xe muốn đưa xe vào HTX, làm phù hiệu hoặc đăng ký chạy Grab), "company_rent" (doanh nghiệp/công ty muốn thuê xe), "other" (việc khác: vay vốn mua xe, bảo hiểm, tập huấn, mua sản phẩm, hỏi đường, tuyển dụng, khiếu nại...), "unknown" (chưa đủ thông tin).
- name: tên khách nếu khách tự giới thiệu, ngược lại null.
- phone: số điện thoại khách để lại (chỉ chữ số, giữ số 0 đầu), ngược lại null. KHÔNG lấy hotline của HTX (0901195816).
- details: các thông tin nhu cầu khách đã nói, khoá tiếng Việt ngắn gọn, ví dụ {"Loại xe":"7 chỗ","Thời gian":"1 tháng","Số lượng":"5 xe","Khu vực":"Thủ Đức","Tên công ty":"..."}. Chỉ ghi điều khách thật sự nói; thông tin khách chưa nói thì BỎ khoá đó, không ghi "chưa cung cấp".
- summary: 1 câu tóm tắt nhu cầu của khách.
Chỉ trả về JSON: {"intent":"...","name":null,"phone":null,"details":{},"summary":"..."}`;

export type Analysis = z.infer<typeof AnalysisSchema>;

function normalizePhone(p: string | null | undefined) {
  if (!p) return null;
  let d = p.replace(/\D/g, "");
  if (d.startsWith("84") && d.length === 11) d = `0${d.slice(2)}`;
  if (!/^0\d{9,10}$/.test(d) || d === "0901195816") return null;
  return d;
}

/**
 * Đọc lại hội thoại, cập nhật nhóm khách và tạo/cập nhật phiếu khách tiềm năng.
 * Chạy nền sau khi bot trả lời; lỗi ở đây không ảnh hưởng tới khách.
 */
export async function analyzeConversation(conversationId: string) {
  const cfg = await getOpenRouterConfig();
  if (!cfg) return null;
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
  });
  if (!conv || conv.isTest) return null;
  const bot = await db.query.bots.findFirst({ where: eq(schema.bots.id, conv.botId), columns: { model: true } });
  if (!bot) return null;

  const history = await db
    .select({ role: schema.messages.role, content: schema.messages.content })
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, conversationId))
    .orderBy(asc(schema.messages.createdAt));
  const lines = history
    .filter((m) => m.role !== "system")
    .slice(-30)
    .map((m) => `${m.role === "user" ? "Khách" : "HTX"}: ${m.content}`);
  if (!history.some((m) => m.role === "user")) return null;

  const res = await chatCompletion(cfg.apiKey, {
    model: bot.model,
    messages: [
      { role: "system", content: ANALYZE_PROMPT },
      { role: "user", content: lines.join("\n") },
    ],
    temperature: 0,
    maxTokens: 500,
    json: true,
  });
  await recordUsage("analyze", res, { botId: conv.botId, conversationId: conv.id });
  const match = res.content.match(/\{[\s\S]*\}/);
  if (!match) return null;
  const parsed = AnalysisSchema.safeParse(JSON.parse(match[0]));
  if (!parsed.success) return null;
  const a = parsed.data;
  const phone = normalizePhone(a.phone);
  const name = a.name?.trim() || null;
  const details = Object.fromEntries(
    Object.entries(a.details ?? {})
      .filter(([, v]) => v != null && String(v).trim() && !/^(chưa|không) (rõ|có|cung cấp|đề cập)|^null$|^n\/a$/i.test(String(v).trim()))
      .map(([k, v]) => [k, String(v)]),
  );

  if (a.intent !== "unknown" && a.intent !== conv.intent) {
    await db.update(schema.conversations).set({ intent: a.intent }).where(eq(schema.conversations.id, conv.id));
  }
  if (conv.contactId && (phone || name)) {
    const contact = await db.query.contacts.findFirst({ where: eq(schema.contacts.id, conv.contactId) });
    if (contact) {
      await db
        .update(schema.contacts)
        .set({ phone: phone ?? contact.phone, name: contact.name || name })
        .where(eq(schema.contacts.id, contact.id));
    }
  }

  // Chỉ tạo phiếu khi khách thuộc một trong 3 nhóm, hoặc đã để lại số điện thoại.
  const isLead = phone || ["driver_rent", "owner_join", "company_rent"].includes(a.intent);
  if (isLead) {
    const existing = await db.query.leads.findFirst({
      where: eq(schema.leads.conversationId, conv.id),
    });
    const data = { ...details, ...(a.summary ? { "Tóm tắt": a.summary } : {}) };
    const type = a.intent === "unknown" ? "other" : a.intent;
    // Khách đến từ link giới thiệu của thành viên rồi chat: gắn người giới thiệu (không ghi đè khi nhân viên đã nhập).
    const leadPhone = existing?.phone || phone;
    const referrerId = existing?.referrerId ?? (await referrerFromContact(conv.contactId, leadPhone));
    if (existing) {
      await db
        .update(schema.leads)
        .set({
          referrerId,
          type: existing.type === "other" || type !== "other" ? type : existing.type,
          name: existing.name || name,
          phone: existing.phone || phone,
          // Mỗi lần phân tích đọc lại toàn bộ hội thoại nên thay mới, tránh khoá trùng nghĩa.
          data: Object.keys(details).length ? data : existing.data,
        })
        .where(eq(schema.leads.id, existing.id));
    } else {
      await db.insert(schema.leads).values({
        botId: conv.botId,
        conversationId: conv.id,
        contactId: conv.contactId,
        type,
        name,
        phone,
        data,
        referrerId,
      });
    }
  }
  return a;
}
