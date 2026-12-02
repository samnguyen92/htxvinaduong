import { after } from "next/server";
import { processIncoming } from "@/lib/channels/inbound";
import { findChannelByKey, readConfig, setStatus } from "@/lib/channels/store";
import type { ZaloConfig } from "@/lib/channels/types";
import * as zalo from "@/lib/channels/zalo";

// Trả lời ngay cho nền tảng, phần gọi AI chạy trong after() và cần đủ thời gian.
export const maxDuration = 60;

export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/zalo/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("zalo", key);
  if (!channel) return new Response("Not found", { status: 404 });

  const cfg = readConfig(channel) as ZaloConfig;
  const raw = await request.text();
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  if (!zalo.verifySignature(cfg, raw, body, request.headers.get("x-zevent-signature"))) {
    after(() =>
      setStatus(channel.id, "error", "Webhook Zalo sai chữ ký: kiểm tra App ID và OA Secret Key"),
    );
    return new Response("Forbidden", { status: 403 });
  }

  const messages = zalo.parseWebhook(body);
  after(async () => {
    for (const m of messages) {
      try {
        await processIncoming(channel, m);
      } catch (e) {
        console.error("[zalo] Lỗi xử lý tin nhắn:", e);
      }
    }
  });
  return Response.json({ ok: true });
}
