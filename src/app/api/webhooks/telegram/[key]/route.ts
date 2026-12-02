import { after } from "next/server";
import { processIncoming } from "@/lib/channels/inbound";
import { findChannelByKey, readConfig } from "@/lib/channels/store";
import * as telegram from "@/lib/channels/telegram";
import type { TelegramConfig } from "@/lib/channels/types";

// Trả lời ngay cho nền tảng, phần gọi AI chạy trong after() và cần đủ thời gian.
export const maxDuration = 60;

export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/telegram/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("telegram", key);
  if (!channel) return new Response("Not found", { status: 404 });

  const cfg = readConfig(channel) as TelegramConfig;
  if (!telegram.verifyRequest(cfg, request.headers)) return new Response("Forbidden", { status: 403 });

  const body = await request.json().catch(() => null);
  const messages = body ? telegram.parseUpdate(body) : [];
  // Trả 200 ngay; xử lý sau để Telegram không gửi lại.
  after(async () => {
    for (const m of messages) {
      try {
        await processIncoming(channel, m);
      } catch (e) {
        console.error("[telegram] Lỗi xử lý tin nhắn:", e);
      }
    }
  });
  return Response.json({ ok: true });
}
