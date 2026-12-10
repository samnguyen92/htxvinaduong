"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getOpenRouterConfig, saveOpenRouterConfig } from "@/lib/ai/config";
import { getKeyInfo, OpenRouterError } from "@/lib/ai/openrouter";
import { reindexMissingQa } from "@/lib/ai/knowledge";
import { getDefaultBot } from "@/lib/bots";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export async function saveApiKey(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const apiKey = String(formData.get("apiKey") ?? "").trim();
  if (!apiKey) return { ok: false, error: "Vui lòng dán API key" };
  if (!apiKey.startsWith("sk-or-")) {
    return { ok: false, error: 'Key OpenRouter thường bắt đầu bằng "sk-or-". Hãy kiểm tra lại.' };
  }
  try {
    await getKeyInfo(apiKey); // kiểm tra key thật trước khi lưu
  } catch (e) {
    return { ok: false, error: e instanceof OpenRouterError ? e.message : "Không kết nối được OpenRouter" };
  }
  await saveOpenRouterConfig({ apiKey });

  // Tạo embedding cho các cặp hỏi-đáp đã nhập trước khi có key.
  let extra = "";
  try {
    const bot = await getDefaultBot();
    const n = await reindexMissingQa(bot.id);
    if (n) extra = ` Đã tạo chỉ mục cho ${n} cặp hỏi – đáp.`;
  } catch {
    /* bỏ qua, có thể làm lại sau */
  }
  revalidatePath("/settings/ai");
  revalidatePath("/dashboard");
  return { ok: true, message: `Đã lưu và kiểm tra API key thành công.${extra}` };
}

export async function checkKey(): Promise<
  { ok: true; usage: number; limitRemaining: number | null } | { ok: false; error: string }
> {
  await requireAdmin();
  const cfg = await getOpenRouterConfig();
  if (!cfg) return { ok: false, error: "Chưa có API key" };
  try {
    const info = await getKeyInfo(cfg.apiKey);
    return { ok: true, usage: info.usage, limitRemaining: info.limitRemaining };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Lỗi không xác định" };
  }
}

const BotSchema = z.object({
  botId: z.uuid(),
  model: z.string().trim().min(3, "Chọn model trả lời"),
  visionModel: z.string().trim().optional(),
  temperature: z.coerce.number().min(0).max(1.5),
  systemPrompt: z.string().trim().min(20, "System prompt quá ngắn"),
  welcomeMessage: z.string().trim().optional(),
  handoffMessage: z.string().trim().optional(),
  welcomeMessageEn: z.string().trim().optional(),
  handoffMessageEn: z.string().trim().optional(),
});

export async function saveBotSettings(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = BotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { botId, ...data } = parsed.data;
  await db
    .update(schema.bots)
    .set({
      ...data,
      visionModel: data.visionModel || null,
      welcomeMessage: data.welcomeMessage || null,
      handoffMessage: data.handoffMessage || null,
      welcomeMessageEn: data.welcomeMessageEn || null,
      handoffMessageEn: data.handoffMessageEn || null,
    })
    .where(eq(schema.bots.id, botId));
  revalidatePath("/settings/ai");
  return { ok: true, message: "Đã lưu cấu hình bot" };
}
