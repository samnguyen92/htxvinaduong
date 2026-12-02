import "server-only";
import { db, schema } from "@/db";
import type { ChatResult } from "./openrouter";

/** Ghi lại chi phí một lần gọi model để thống kê. Lỗi ghi không được làm hỏng luồng chính. */
export async function recordUsage(
  kind: "reply" | "analyze" | "vision",
  result: Pick<ChatResult, "model" | "tokensIn" | "tokensOut" | "costUsd">,
  ctx: { botId?: string | null; conversationId?: string | null; isTest?: boolean } = {},
) {
  try {
    await db.insert(schema.aiUsage).values({
      kind,
      botId: ctx.botId ?? null,
      conversationId: ctx.conversationId ?? null,
      isTest: ctx.isTest ?? false,
      model: result.model,
      tokensIn: result.tokensIn,
      tokensOut: result.tokensOut,
      costUsd: result.costUsd?.toString() ?? null,
    });
  } catch (e) {
    console.error("[usage] Không ghi được chi phí AI:", e);
  }
}
