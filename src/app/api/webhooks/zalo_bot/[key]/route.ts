import { after } from "next/server";
import { processIncoming } from "@/lib/channels/inbound";
import { findChannelByKey, readConfig } from "@/lib/channels/store";
import * as zaloBot from "@/lib/channels/zalo-bot";
import type { ZaloBotConfig } from "@/lib/channels/types";
import { handleMemberLink, parseMemberLinkText } from "@/lib/member-notify";
import { handleZaloGroupMessage } from "@/lib/zalo-bot-groups";

// Trả lời ngay cho Zalo, phần gọi AI chạy trong after() và cần đủ thời gian.
export const maxDuration = 60;

export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/zalo_bot/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("zalo_bot", key);
  if (!channel) return new Response("Not found", { status: 404 });

  const cfg = readConfig(channel) as ZaloBotConfig;
  if (!zaloBot.verifyRequest(cfg, request.headers)) return new Response("Forbidden", { status: 403 });

  const body = await request.json().catch(() => null);
  // Tin trong nhóm Zalo (có người nhắc tên bot): liên kết nhóm nhận báo / hỏi thống kê. Không tạo hội thoại khách.
  const group = zaloBot.parseGroupMessage(body);
  if (group) {
    after(() =>
      handleZaloGroupMessage(channel, group).catch((e) => console.error("[zalo_bot] Lỗi xử lý tin trong nhóm:", e)),
    );
    return Response.json({ ok: true });
  }
  const messages = zaloBot.parseUpdate(body);
  // Trả 200 ngay (kể cả lượt Zalo gọi thử khi đăng ký webhook); xử lý sau để Zalo không gửi lại.
  after(async () => {
    for (const m of messages) {
      try {
        // Thành viên (tài xế) gửi "KETNOI MÃ" để nhận báo chuyến: không tạo hội thoại khách.
        const code = parseMemberLinkText(m.text);
        if (code) await handleMemberLink(channel, { chatId: m.externalUserId, name: m.profile?.name ?? "", code });
        else await processIncoming(channel, m);
      } catch (e) {
        console.error("[zalo_bot] Lỗi xử lý tin nhắn:", e);
      }
    }
  });
  return Response.json({ ok: true });
}
