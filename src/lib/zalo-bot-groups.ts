import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { readConfig } from "@/lib/channels/store";
import type { ZaloBotConfig } from "@/lib/channels/types";
import * as zaloBot from "@/lib/channels/zalo-bot";
import { LINK_CODE_INVALID, linkGroup } from "@/lib/notify-groups";
import { parsePeriodText, plain } from "@/lib/periods";
import { renderStats } from "@/lib/telegram-stats";
import { getWebsiteReport } from "@/lib/website-stats";

/**
 * Tin nhắc tên Zalo Bot trong nhóm Zalo:
 * - "lienket MÃ [tên nhóm]": liên kết nhóm nhận báo (mã tạo trong Cài đặt → Thông báo);
 * - câu hỏi thống kê ("thống kê hôm qua", "7 ngày qua bao nhiêu khách?") trong nhóm đã liên kết.
 * Câu khác (ví dụ nhân viên trả lời tin báo của bot) thì bỏ qua để không tốn lượt tin của Zalo Bot.
 */

export const ZALO_STATS_HELP =
  "📊 Hỏi thống kê: nhắc tên bot kèm câu hỏi, ví dụ\n" +
  "• thống kê — hôm nay\n" +
  "• thống kê hôm qua\n" +
  "• thống kê 7 ngày (hoặc 30, 90 ngày, tuần này, tháng này)";

const HELP_RE = /\b(help|giup|huong dan|lenh)\b/;
/**
 * Câu hỏi số liệu. Cố ý hẹp: nhân viên trả lời tin báo của bot ("khách này em nhận") cũng tới bot,
 * không được trả lời bằng thống kê.
 */
const STATS_RE = /\b(thong ?ke|stats?|bao nhieu|so lieu|bao cao|truy cap)\b/;

export async function handleZaloGroupMessage(channel: Channel, msg: zaloBot.GroupMessage) {
  const cfg = readConfig(channel) as ZaloBotConfig;
  const reply = (text: string) =>
    zaloBot.sendLong(cfg, msg.chatId, text).catch((e) => {
      console.error("[zalo_bot] Không trả lời được trong nhóm:", e instanceof Error ? e.message : e);
    });

  const link = zaloBot.parseGroupLink(msg.text);
  if (link) {
    const ok = await linkGroup(channel, { chatId: msg.chatId, threadId: "", title: link.title, code: link.code });
    if (!ok) return reply(zaloBot.htmlToText(LINK_CODE_INVALID));
    const group = await findGroup(channel, msg.chatId);
    // Lần đầu liên kết không kèm tên: đặt tên mặc định để phân biệt trong trang quản trị.
    if (group && !group.title) {
      await db
        .update(schema.notifyGroups)
        .set({ title: `Nhóm Zalo ${msg.chatId.slice(-4)}` })
        .where(eq(schema.notifyGroups.id, group.id));
    }
    return reply(
      "✅ Đã liên kết nhóm này với Vinaduong CSKH.\n" +
        "Nhóm sẽ nhận báo khi khách cần nhân viên. Quản trị viên chọn loại tin nhận trong Cài đặt → Thông báo.\n\n" +
        ZALO_STATS_HELP,
    );
  }

  const q = plain(msg.text);
  const wantsHelp = HELP_RE.test(q);
  if (!wantsHelp && !STATS_RE.test(q)) return;

  if (!(await findGroup(channel, msg.chatId))) {
    return reply(
      "🔒 Nhóm này chưa liên kết với Vinaduong CSKH.\n" +
        "Quản trị viên tạo mã trong Cài đặt → Thông báo → Nhóm nhận báo, rồi nhắc tên bot và gửi: lienket MÃ",
    );
  }
  if (wantsHelp) return reply(ZALO_STATS_HELP);
  await zaloBot.sendTyping(cfg, msg.chatId);
  const report = await getWebsiteReport(parsePeriodText(msg.text));
  return reply(zaloBot.htmlToText(renderStats(report)));
}

async function findGroup(channel: Channel, chatId: string) {
  return db.query.notifyGroups.findFirst({
    where: and(eq(schema.notifyGroups.channelId, channel.id), eq(schema.notifyGroups.chatId, chatId)),
  });
}
