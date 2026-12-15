import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { readConfig } from "@/lib/channels/store";
import * as telegram from "@/lib/channels/telegram";
import { CHANNEL_LABELS, type ChannelType, type TelegramConfig } from "@/lib/channels/types";
import { formatDate, parsePeriodText, plain, previousPeriod } from "@/lib/periods";
import { CLICK_EVENTS, getWebsiteReport, type WebsiteReport } from "@/lib/website-stats";

/**
 * Hỏi bot về số liệu trong nhóm Telegram nhận báo: `/thongke`, `/thongke homqua`, `/thongke 7`,
 * hoặc nhắc tên bot kèm câu hỏi ("@bot hôm qua có bao nhiêu người vào web?").
 * Chỉ nhóm đã liên kết (/lienket) mới xem được, để số liệu không lộ ra nhóm lạ có thêm bot.
 */

const nf = new Intl.NumberFormat("vi-VN");
const esc = telegram.escapeHtml;

function delta(now: number, prev: number, prevLabel: string) {
  if (!prev) return "";
  const p = Math.round(((now - prev) / prev) * 100);
  if (p === 0) return ` (bằng ${prevLabel})`;
  return ` (${p > 0 ? "▲ +" : "▼ "}${p}% so với ${prevLabel})`;
}

export const STATS_HELP =
  "📊 <b>Hỏi thống kê</b>\n" +
  "• /thongke — hôm nay\n" +
  "• /thongke homqua — hôm qua\n" +
  "• /thongke 7 — 7 ngày qua (hoặc 30, 90…)\n" +
  "Hoặc nhắc tên bot kèm câu hỏi, ví dụ: <i>hôm qua có bao nhiêu người vào web?</i>";

/** Nội dung tin thống kê (HTML của Telegram). */
export function renderStats(r: WebsiteReport) {
  const p = r.period;
  const prevLabel = previousPeriod(p).label;
  const when = p.days === 1 ? formatDate(p.start) : `${formatDate(p.start)} – ${formatDate(p.end)}`;
  const lines: string[] = [`📊 <b>Thống kê ${esc(p.label)}</b> (${when})`, ""];

  lines.push("🌐 <b>Website</b> (Google Analytics)");
  if (r.ga.status === "ok") {
    const g = r.ga.data;
    lines.push(`• Người truy cập: <b>${nf.format(g.totals.users)}</b>${delta(g.totals.users, g.prev.users, prevLabel)}`);
    lines.push(`• Lượt xem trang: ${nf.format(g.totals.views)} · Phiên: ${nf.format(g.totals.sessions)} · Người mới: ${nf.format(g.totals.newUsers)}`);
    if (g.online != null) lines.push(`• Đang xem web (30 phút qua): ${nf.format(g.online)}`);
    const clicks = (Object.keys(CLICK_EVENTS) as (keyof typeof CLICK_EVENTS)[])
      .filter((k) => g.clicks[k])
      .map((k) => `${CLICK_EVENTS[k]} ${nf.format(g.clicks[k])}`);
    if (clicks.length) lines.push(`• ${clicks.join(" · ")}`);
    if (g.sources.length) lines.push(`• Nguồn: ${g.sources.slice(0, 3).map((s) => `${esc(s.label)} ${nf.format(s.sessions)}`).join(" · ")}`);
    if (g.pages.length) {
      lines.push("• Trang xem nhiều:");
      for (const pg of g.pages.slice(0, 3)) lines.push(`   ${esc(pg.path)} — ${nf.format(pg.views)} lượt`);
    }
  } else {
    lines.push(`• ${esc(r.ga.status === "off" ? `Chưa kết nối: ${r.ga.reason}` : `Lỗi: ${r.ga.error}`)}`);
  }
  lines.push("");

  lines.push("🔎 <b>Tìm kiếm Google</b> (Search Console)");
  if (r.sc.status === "ok") {
    const s = r.sc.data;
    lines.push(
      `• Lượt nhấp: <b>${nf.format(s.totals.clicks)}</b>${delta(s.totals.clicks, s.prev.clicks, prevLabel)} · Hiển thị: ${nf.format(s.totals.impressions)}`,
    );
    if (s.queries.length) lines.push(`• Từ khoá: ${s.queries.slice(0, 3).map((q) => `“${esc(q.key)}” ${nf.format(q.clicks)}`).join(" · ")}`);
    lines.push("<i>Số liệu tìm kiếm thường trễ 2–3 ngày.</i>");
  } else {
    lines.push(`• ${esc(r.sc.status === "off" ? `Chưa kết nối: ${r.sc.reason}` : `Lỗi: ${r.sc.error}`)}`);
  }
  lines.push("");

  lines.push("💬 <b>Khách nhắn tin</b>");
  if (r.chat.status === "ok") {
    const c = r.chat.data;
    const byCh = (Object.entries(c.byChannel) as [ChannelType, number][]).map(([t, n]) => `${CHANNEL_LABELS[t]} ${nf.format(n)}`);
    lines.push(`• Hội thoại mới: <b>${nf.format(c.newConversations)}</b>${byCh.length ? ` (${byCh.join(" · ")})` : ""}`);
    lines.push(`• Khách nhắn: ${nf.format(c.activeConversations)} người · ${nf.format(c.customerMessages)} tin`);
    lines.push(`• Chuyển nhân viên: ${nf.format(c.handoffs)} lần · Nhân viên trả lời: ${nf.format(c.staffReplies)} tin`);
    lines.push(`• Khách tiềm năng: <b>${nf.format(c.leads)}</b> (đăng ký trên website: ${nf.format(c.webFormLeads)})`);
  } else {
    lines.push(`• Lỗi: ${esc(r.chat.status === "error" ? r.chat.error : r.chat.reason)}`);
  }
  return lines.join("\n");
}

export async function handleStatsCommand(channel: Channel, cmd: telegram.StatsCommand) {
  const cfg = readConfig(channel) as TelegramConfig;
  const reply = (html: string) =>
    telegram.sendRich(cfg, cmd.chatId, { html, threadId: cmd.threadId || undefined }).catch((e) => {
      console.error("[telegram-stats] Không trả lời được trong nhóm:", e instanceof Error ? e.message : e);
    });

  const linked = await db.query.notifyGroups.findFirst({
    where: and(eq(schema.notifyGroups.channelId, channel.id), eq(schema.notifyGroups.chatId, cmd.chatId)),
  });
  if (!linked) {
    await reply(
      "🔒 Nhóm này chưa liên kết với Vinaduong CSKH nên không xem được thống kê.\n" +
        "Quản trị viên tạo mã trong <b>Cài đặt → Thông báo → Nhóm nhận báo</b> rồi gõ <code>/lienket MÃ</code> trong nhóm.",
    );
    return;
  }
  if (/\b(help|giup|huong dan|lenh)\b/.test(plain(cmd.text))) {
    await reply(STATS_HELP);
    return;
  }
  await telegram.sendTyping(cfg, cmd.chatId);
  const report = await getWebsiteReport(parsePeriodText(cmd.text));
  await reply(renderStats(report));
}
