import { after } from "next/server";
import { processIncoming } from "@/lib/channels/inbound";
import { findChannelByKey, readConfig } from "@/lib/channels/store";
import * as telegram from "@/lib/channels/telegram";
import type { TelegramConfig } from "@/lib/channels/types";
import { handleMemberLink, parseMemberLinkText } from "@/lib/member-notify";
import { handleGroupLink } from "@/lib/notify-groups";
import { handleCallback, handleStaffLinkStart } from "@/lib/telegram-staff";
import { handleStatsCommand } from "@/lib/telegram-stats";

// Trả lời ngay cho nền tảng, phần gọi AI chạy trong after() và cần đủ thời gian.
export const maxDuration = 60;

export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/telegram/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("telegram", key);
  if (!channel) return new Response("Not found", { status: 404 });

  const cfg = readConfig(channel) as TelegramConfig;
  if (!telegram.verifyRequest(cfg, request.headers)) return new Response("Forbidden", { status: 403 });

  const body = await request.json().catch(() => null);
  // Lệnh /lienket trong nhóm: liên kết nhóm nhận báo cho nhân viên (bot không trả lời khách trong nhóm).
  const link = body ? telegram.parseGroupLinkCommand(body, cfg.botUsername) : null;
  if (link) {
    after(() =>
      handleGroupLink(channel, link).catch((e) => console.error("[telegram] Lỗi liên kết nhóm nhận báo:", e)),
    );
    return Response.json({ ok: true });
  }
  // Hỏi thống kê trong nhóm nhận báo: /thongke hoặc nhắc tên bot.
  const stats = body ? telegram.parseStatsCommand(body, cfg.botUsername) : null;
  if (stats) {
    after(() => handleStatsCommand(channel, stats).catch((e) => console.error("[telegram] Lỗi trả lời thống kê:", e)));
    return Response.json({ ok: true });
  }
  // Nhân viên bấm nút "Tiếp nhận" dưới tin báo trong nhóm.
  const callback = body ? telegram.parseCallbackQuery(body) : null;
  if (callback) {
    after(() => handleCallback(channel, callback).catch((e) => console.error("[telegram] Lỗi xử lý nút bấm:", e)));
    return Response.json({ ok: true });
  }
  // Nhân viên mở đường dẫn liên kết tài khoản (không tạo hội thoại khách).
  const staffLink = body ? telegram.parseStaffLinkStart(body) : null;
  if (staffLink) {
    after(() =>
      handleStaffLinkStart(channel, staffLink).catch((e) => console.error("[telegram] Lỗi liên kết tài khoản nhân viên:", e)),
    );
    return Response.json({ ok: true });
  }
  // Thành viên (tài xế) kết nối nhận báo chuyến: "/start tv_MÃ" hoặc "KETNOI MÃ" (không tạo hội thoại khách).
  const priv = body ? telegram.parsePrivateText(body) : null;
  const memberCode = priv ? parseMemberLinkText(priv.text) : null;
  if (priv && memberCode) {
    after(() =>
      handleMemberLink(channel, { chatId: priv.chatId, name: priv.name, code: memberCode }).catch((e) =>
        console.error("[telegram] Lỗi kết nối thành viên:", e),
      ),
    );
    return Response.json({ ok: true });
  }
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
