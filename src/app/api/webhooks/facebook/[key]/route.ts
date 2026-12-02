import { after } from "next/server";
import * as facebook from "@/lib/channels/facebook";
import { processIncoming } from "@/lib/channels/inbound";
import { findChannelByKey, readConfig, setStatus } from "@/lib/channels/store";
import type { FacebookConfig } from "@/lib/channels/types";

/** Meta gọi GET để xác minh URL webhook khi cấu hình. */
// Trả lời ngay cho nền tảng, phần gọi AI chạy trong after() và cần đủ thời gian.
export const maxDuration = 60;

export async function GET(request: Request, ctx: RouteContext<"/api/webhooks/facebook/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("facebook", key);
  if (!channel) return new Response("Not found", { status: 404 });
  const cfg = readConfig(channel) as FacebookConfig;
  const url = new URL(request.url);
  if (url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === cfg.verifyToken) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/facebook/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("facebook", key);
  if (!channel) return new Response("Not found", { status: 404 });

  const cfg = readConfig(channel) as FacebookConfig;
  const raw = await request.text();
  if (!facebook.verifySignature(cfg, raw, request.headers.get("x-hub-signature-256"))) {
    after(() => setStatus(channel.id, "error", "Webhook Facebook sai chữ ký: kiểm tra lại App Secret"));
    return new Response("Forbidden", { status: 403 });
  }

  let messages: ReturnType<typeof facebook.parseWebhook> = [];
  try {
    messages = facebook.parseWebhook(JSON.parse(raw), cfg);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  after(async () => {
    for (const m of messages) {
      try {
        await processIncoming(channel, m);
      } catch (e) {
        console.error("[facebook] Lỗi xử lý tin nhắn:", e);
      }
    }
  });
  return new Response("EVENT_RECEIVED", { status: 200 });
}
