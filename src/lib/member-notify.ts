import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel, Trip } from "@/db/schema";
import { appUrl, readConfig } from "@/lib/channels/store";
import * as telegram from "@/lib/channels/telegram";
import type { TelegramConfig, ZaloBotConfig } from "@/lib/channels/types";
import * as zaloBot from "@/lib/channels/zalo-bot";
import { formatVnd } from "./members-shared";

/**
 * Báo riêng cho thành viên (tài xế) qua bot Zalo / Telegram của HTX: chuyến mới, chuyến đổi giờ, chuyến bị huỷ.
 * Thành viên kết nối bằng mã 6 ký tự lấy ở trang thành viên: gửi "KETNOI MÃ" cho bot (Telegram: bấm đường dẫn).
 * Gửi tin không bao giờ làm hỏng thao tác của nhân viên.
 */

const LINK_KEY_PREFIX = "member_notify_link:";
const LINK_TTL_MS = 30 * 60_000;
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const TG_MEMBER_PREFIX = "tv_";

type LinkCode = { code: string; expiresAt: number };

/** Kênh bot đang bật mà thành viên có thể kết nối. */
export async function notifyChannels() {
  const rows = await db
    .select()
    .from(schema.channels)
    .where(and(eq(schema.channels.enabled, true), inArray(schema.channels.type, ["telegram", "zalo_bot"])));
  return rows.map((c) => {
    const cfg = readConfig(c) as TelegramConfig | ZaloBotConfig;
    return {
      id: c.id,
      type: c.type as "telegram" | "zalo_bot",
      name: c.name,
      botName: c.type === "telegram" ? (cfg as TelegramConfig).botUsername : (cfg as ZaloBotConfig).botName,
    };
  });
}

/** Tạo mã kết nối mới cho thành viên (thay mã cũ). Dùng một lần, hết hạn sau 30 phút. */
export async function createMemberLinkCode(memberId: string): Promise<LinkCode> {
  // Mã phải khác mọi mã đang dùng của thành viên khác.
  for (let i = 0; i < 20; i++) {
    const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
    const [hit] = await db
      .select({ key: schema.settings.key })
      .from(schema.settings)
      .where(and(like(schema.settings.key, `${LINK_KEY_PREFIX}%`), sql`${schema.settings.value}->>'code' = ${code}`))
      .limit(1);
    if (hit) continue;
    const value: LinkCode = { code, expiresAt: Date.now() + LINK_TTL_MS };
    await db
      .insert(schema.settings)
      .values({ key: `${LINK_KEY_PREFIX}${memberId}`, value })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
    return value;
  }
  throw new Error("Không tạo được mã");
}

export async function pendingMemberLinkCode(memberId: string) {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, `${LINK_KEY_PREFIX}${memberId}`) });
  const v = row?.value as LinkCode | undefined;
  return v && v.expiresAt > Date.now() ? v : null;
}

export async function unlinkMemberNotify(memberId: string) {
  await db
    .update(schema.members)
    .set({ notifyChannelId: null, notifyChatId: null, notifyName: null, notifyLinkedAt: null })
    .where(eq(schema.members.id, memberId));
}

/** "KETNOI ABC123" / "kết nối ABC123" / "TX ABC123" (có thể kèm "/start tv_ABC123" của Telegram). */
export function parseMemberLinkText(text: string): string | null {
  const t = text.normalize("NFC").trim();
  const m =
    t.match(/^(?:k[eếê]t\s*n[oốô]i|tx)\s*[:\-]?\s*([A-Za-z0-9]{6})$/iu) ??
    t.match(new RegExp(`^/start\\s+${TG_MEMBER_PREFIX}([A-Za-z0-9]{6})$`));
  return m ? m[1]!.toUpperCase() : null;
}

/** Dùng mã để gắn chat này với thành viên. Trả lời luôn trong chat. */
export async function handleMemberLink(channel: Channel, chat: { chatId: string; name: string; code: string }) {
  const [row] = await db
    .select({ key: schema.settings.key, value: schema.settings.value })
    .from(schema.settings)
    .where(and(like(schema.settings.key, `${LINK_KEY_PREFIX}%`), sql`${schema.settings.value}->>'code' = ${chat.code}`))
    .limit(1);
  const v = row?.value as LinkCode | undefined;
  const member =
    row && v && v.expiresAt > Date.now()
      ? await db.query.members.findFirst({
          where: eq(schema.members.id, row.key.slice(LINK_KEY_PREFIX.length)),
          columns: { id: true, name: true, status: true },
        })
      : null;
  if (!row || !member || member.status !== "active") {
    await reply(
      channel,
      chat.chatId,
      "❌ Mã kết nối không đúng hoặc đã hết hạn.\nVào trang Thành viên → <b>Tài khoản</b> → <b>Nhận báo chuyến đi</b> để lấy mã mới.",
    );
    return false;
  }
  await db.transaction(async (tx) => {
    await tx.delete(schema.settings).where(eq(schema.settings.key, row.key));
    // Một chat chỉ nhận báo cho một thành viên.
    await tx
      .update(schema.members)
      .set({ notifyChannelId: null, notifyChatId: null, notifyName: null, notifyLinkedAt: null })
      .where(and(eq(schema.members.notifyChannelId, channel.id), eq(schema.members.notifyChatId, chat.chatId)));
    await tx
      .update(schema.members)
      .set({ notifyChannelId: channel.id, notifyChatId: chat.chatId, notifyName: chat.name || null, notifyLinkedAt: new Date() })
      .where(eq(schema.members.id, member.id));
  });
  await reply(
    channel,
    chat.chatId,
    `✅ Đã kết nối với tài khoản thành viên <b>${telegram.escapeHtml(member.name)}</b> (HTX Vinaduong).\n` +
      "Bạn sẽ nhận tin ở đây khi được giao chuyến mới, khi chuyến đổi giờ hoặc bị huỷ.",
  );
  return true;
}

async function reply(channel: Channel, chatId: string, html: string, link?: { url: string; text: string }) {
  if (channel.type === "telegram") {
    const cfg = readConfig(channel) as TelegramConfig;
    await telegram.sendRich(cfg, chatId, { html, buttons: link ? [{ text: link.text, url: link.url }] : undefined });
  } else {
    const cfg = readConfig(channel) as ZaloBotConfig;
    await zaloBot.sendLong(cfg, chatId, zaloBot.htmlToText(html) + (link ? `\n\n👉 ${link.url}` : ""));
  }
}

export type NotifyResult = "sent" | "not_linked" | "failed";

/** Gửi tin cho thành viên đã kết nối. Không ném lỗi. */
export async function notifyMember(memberId: string, html: string, link?: { url: string; text: string }): Promise<NotifyResult> {
  try {
    const m = await db.query.members.findFirst({
      where: eq(schema.members.id, memberId),
      columns: { notifyChannelId: true, notifyChatId: true },
    });
    if (!m?.notifyChannelId || !m.notifyChatId) return "not_linked";
    const channel = await db.query.channels.findFirst({ where: eq(schema.channels.id, m.notifyChannelId) });
    if (!channel?.enabled) return "not_linked";
    await reply(channel, m.notifyChatId, html, link);
    return "sent";
  } catch (e) {
    console.error("[member-notify] Không gửi được tin cho thành viên:", e instanceof Error ? e.message : e);
    return "failed";
  }
}

// ---------- Tin chuyến đi ----------

export type TripNotice = "assigned" | "changed" | "cancelled";

function when(d: Date) {
  return d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function tripNoticeHtml(t: Pick<Trip, "code" | "pickup" | "dropoff" | "pickupAt" | "price" | "fee" | "passengers" | "vehicleType" | "note">, kind: TripNotice) {
  const head = {
    assigned: "🚗 <b>Bạn được giao chuyến mới</b>",
    changed: "✏️ <b>Chuyến của bạn vừa được cập nhật</b>",
    cancelled: "🚫 <b>Chuyến đã bị huỷ</b>",
  }[kind];
  const e = telegram.escapeHtml;
  return [
    `${head} · ${t.code}`,
    `🕒 ${when(t.pickupAt)}`,
    `📍 ${e(t.pickup)} → ${e(t.dropoff)}`,
    ...(kind === "cancelled"
      ? []
      : [
          [t.passengers && `👥 ${t.passengers} khách`, t.vehicleType && `Xe ${e(t.vehicleType)}`].filter(Boolean).join(" · "),
          `💵 Giá ${formatVnd(t.price)}${t.fee > 0 ? ` · bạn nhận ${formatVnd(t.price - t.fee)}` : ""}`,
          ...(t.note ? [`📝 ${e(t.note)}`] : []),
          kind === "assigned" ? "👉 Vào trang thành viên để Nhận chuyến (xem số điện thoại khách) hoặc Từ chối." : "",
        ]),
  ]
    .filter(Boolean)
    .join("\n");
}

export async function notifyTrip(t: Trip, kind: TripNotice): Promise<NotifyResult> {
  if (!t.memberId) return "not_linked";
  return notifyMember(
    t.memberId,
    tripNoticeHtml(t, kind),
    kind === "cancelled" ? undefined : { url: `${appUrl()}/thanh-vien/dich-vu#chuyen-di`, text: "Mở chuyến đi" },
  );
}

export const NOTIFY_RESULT_TEXT: Record<NotifyResult, string> = {
  sent: "đã nhắn báo tài xế",
  not_linked: "tài xế chưa bật nhận báo (hoặc bot Zalo / Telegram đang tắt), hãy gọi báo",
  failed: "nhắn báo tài xế không được, hãy gọi báo",
};
