import "server-only";
import { randomInt } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { appUrl, readConfig } from "@/lib/channels/store";
import * as telegram from "@/lib/channels/telegram";
import { CHANNEL_LABELS, type ChannelType, type TelegramConfig } from "@/lib/channels/types";
import { INTENT_LABELS, type Intent, type NotifyEvent } from "@/lib/labels";

/**
 * Nhóm chat nhận báo (hiện là nhóm Telegram): khi bot chuyển khách cho nhân viên, nhắc lại,
 * khách nhắn thêm, khách đăng ký tư vấn trên website. Mỗi nhóm có bộ lọc riêng theo sự kiện,
 * nhóm khách và kênh. Gửi vào nhóm không bao giờ làm hỏng luồng trả lời khách.
 */

type NotifyGroup = typeof schema.notifyGroups.$inferSelect;

// ---------- Mã liên kết nhóm ----------

const LINK_KEY = "notify_group_link";
const LINK_TTL_MS = 30 * 60_000;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type LinkCode = { code: string; expiresAt: number };

/** Tạo mã liên kết mới (thay mã cũ). Dùng một lần, hết hạn sau 30 phút. */
export async function createLinkCode(): Promise<LinkCode> {
  const code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  const value: LinkCode = { code, expiresAt: Date.now() + LINK_TTL_MS };
  await db
    .insert(schema.settings)
    .values({ key: LINK_KEY, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  return value;
}

export async function getLinkCode(): Promise<LinkCode | null> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, LINK_KEY) });
  const v = row?.value as LinkCode | undefined;
  return v?.code && v.expiresAt > Date.now() ? v : null;
}

export async function clearLinkCode() {
  await db.delete(schema.settings).where(eq(schema.settings.key, LINK_KEY));
}

/** Xử lý lệnh `/lienket MÃ` gửi trong một nhóm Telegram có bot của kênh. */
export async function handleGroupLink(channel: Channel, cmd: telegram.GroupLinkCommand) {
  const cfg = readConfig(channel) as TelegramConfig;
  const reply = (html: string) =>
    telegram.sendRich(cfg, cmd.chatId, { html, threadId: cmd.threadId || undefined }).catch((e) => {
      console.error("[notify-groups] Không trả lời được trong nhóm:", e instanceof Error ? e.message : e);
    });

  const active = await getLinkCode();
  if (!active || cmd.code.toUpperCase() !== active.code) {
    await reply(
      "❌ Mã liên kết không đúng hoặc đã hết hạn.\nQuản trị viên tạo mã mới trong <b>Cài đặt → Thông báo → Nhóm nhận báo</b>.",
    );
    return;
  }
  await clearLinkCode();
  await db
    .insert(schema.notifyGroups)
    .values({ channelId: channel.id, chatId: cmd.chatId, threadId: cmd.threadId, title: cmd.title })
    .onConflictDoUpdate({
      target: [schema.notifyGroups.channelId, schema.notifyGroups.chatId, schema.notifyGroups.threadId],
      set: { title: cmd.title, enabled: true, lastError: null },
    });
  await reply(
    `✅ Đã liên kết nhóm <b>${telegram.escapeHtml(cmd.title)}</b> với Vinaduong CSKH.\n` +
      "Nhóm sẽ nhận báo khi khách cần nhân viên. Quản trị viên chọn loại tin nhận trong <b>Cài đặt → Thông báo</b>.",
  );
}

// ---------- Gửi vào nhóm ----------

/** Một tin báo, chưa gắn với nhóm cụ thể (mỗi nhóm có thể che số điện thoại). */
export type GroupAlert = {
  event: NotifyEvent;
  /** Nhóm khách, dùng để lọc. */
  intent: Intent;
  /** Kênh khách nhắn / nguồn, dùng để lọc. */
  channelType: ChannelType;
  render: (opts: { hidePhone: boolean }) => string;
  /** Đường dẫn trong trang quản trị, ví dụ `/inbox?c=...`. */
  path: string;
  buttonText: string;
};

export function maskPhone(phone: string) {
  return phone.length > 6 ? `${phone.slice(0, 4)}***${phone.slice(-3)}` : "***";
}

function short(text: string, max: number) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function matches(group: Pick<NotifyGroup, "enabled" | "events" | "intents" | "channelTypes">, alert: Pick<GroupAlert, "event" | "intent" | "channelType">) {
  return (
    group.enabled &&
    group.events.includes(alert.event) &&
    (group.intents.length === 0 || group.intents.includes(alert.intent)) &&
    (group.channelTypes.length === 0 || group.channelTypes.includes(alert.channelType))
  );
}

async function sendToGroup(group: NotifyGroup, channel: Channel, html: string, button?: { text: string; url: string }) {
  const cfg = readConfig(channel) as TelegramConfig;
  let chatId = group.chatId;
  const msg = { html, threadId: group.threadId || undefined, button };
  try {
    try {
      await telegram.sendRich(cfg, chatId, msg);
    } catch (e) {
      // Nhóm thường được nâng cấp thành siêu nhóm thì đổi chat id: cập nhật rồi gửi lại.
      if (!(e instanceof telegram.TelegramError) || !e.migrateToChatId) throw e;
      chatId = e.migrateToChatId;
      await db
        .update(schema.notifyGroups)
        .set({ chatId })
        .where(eq(schema.notifyGroups.id, group.id))
        .catch(() => {});
      await telegram.sendRich(cfg, chatId, msg);
    }
    await db
      .update(schema.notifyGroups)
      .set({ lastSentAt: new Date(), lastError: null })
      .where(eq(schema.notifyGroups.id, group.id));
    return { ok: true as const };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const error = /kicked|not a member|chat not found|bot was blocked/i.test(raw)
      ? `Bot không còn ở trong nhóm (${raw}). Thêm lại bot vào nhóm rồi liên kết lại.`
      : /not enough rights|have no rights/i.test(raw)
        ? `Bot không có quyền gửi tin trong nhóm (${raw}).`
        : raw;
    console.error(`[notify-groups] Gửi vào nhóm "${group.title}" thất bại:`, raw);
    await db
      .update(schema.notifyGroups)
      .set({ lastError: error })
      .where(eq(schema.notifyGroups.id, group.id))
      .catch(() => {});
    return { ok: false as const, error };
  }
}

/** Nút mở trang quản trị. Telegram chỉ nhận nút https, khi chạy trên máy thì ghi đường dẫn vào tin. */
function link(path: string, text: string) {
  const url = `${appUrl()}${path}`;
  return url.startsWith("https://") ? { button: { text, url }, suffix: "" } : { button: undefined, suffix: `\n🔗 ${url}` };
}

async function loadGroups() {
  return db
    .select({ group: schema.notifyGroups, channel: schema.channels })
    .from(schema.notifyGroups)
    .innerJoin(schema.channels, eq(schema.channels.id, schema.notifyGroups.channelId))
    .where(and(eq(schema.notifyGroups.enabled, true), eq(schema.channels.type, "telegram")));
}

/** Gửi tin báo vào mọi nhóm có bộ lọc khớp. Không ném lỗi. */
export async function sendGroupAlert(alert: GroupAlert) {
  try {
    const targets = (await loadGroups()).filter(({ group }) => matches(group, alert));
    const { button, suffix } = link(alert.path, alert.buttonText);
    await Promise.all(
      targets.map(({ group, channel }) =>
        sendToGroup(group, channel, alert.render({ hidePhone: group.hidePhone }) + suffix, button),
      ),
    );
    return targets.length;
  } catch (e) {
    console.error("[notify-groups] Lỗi khi gửi báo vào nhóm:", e);
    return 0;
  }
}

/** Có nhóm nào đang bật cho sự kiện này mà lọc theo nhóm khách không (khi đó nên chờ AI xếp nhóm khách). */
async function needsIntent(event: NotifyEvent) {
  const groups = await loadGroups();
  return groups.some(({ group }) => group.events.includes(event) && group.intents.length > 0);
}

const HEADINGS: Record<Exclude<NotifyEvent, "web_lead">, string> = {
  handoff: "🔔 <b>Khách cần nhân viên</b>",
  message: "💬 <b>Khách nhắn thêm</b>",
  reminder: "⏰ <b>Khách vẫn đang chờ</b>",
};

/** Chờ promise tối đa `ms` mili giây (không ném lỗi). */
async function waitAtMost(p: Promise<unknown>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([p.catch(() => {}), new Promise((r) => (timer = setTimeout(r, ms)))]);
  clearTimeout(timer);
}

/**
 * Báo vào nhóm về một hội thoại cần nhân viên.
 * `waitFor`: lần phân tích hội thoại đang chạy; nếu khách chưa được xếp nhóm và có nhóm lọc theo nhóm khách
 * thì chờ phân tích xong (tối đa 20 giây) để gửi đúng nhóm.
 */
export async function notifyGroupsForConversation(
  conversationId: string,
  kind: Exclude<NotifyEvent, "web_lead">,
  reason?: string,
  waitFor?: Promise<unknown>,
) {
  try {
    const read = () =>
      db.query.conversations.findFirst({
        where: eq(schema.conversations.id, conversationId),
        columns: { intent: true, isTest: true, status: true, assignedTo: true, contactId: true, channelId: true },
      });
    let conv = await read();
    if (!conv || conv.isTest) return 0;
    if (waitFor && conv.intent === "unknown" && (await needsIntent(kind))) {
      await waitAtMost(waitFor, 20_000);
      conv = (await read()) ?? conv;
    }

    const [contact, channel, lead, last, assignee] = await Promise.all([
      conv.contactId
        ? db.query.contacts.findFirst({ where: eq(schema.contacts.id, conv.contactId), columns: { name: true, phone: true } })
        : undefined,
      conv.channelId
        ? db.query.channels.findFirst({ where: eq(schema.channels.id, conv.channelId), columns: { type: true } })
        : undefined,
      db.query.leads.findFirst({
        where: eq(schema.leads.conversationId, conversationId),
        columns: { name: true, phone: true },
      }),
      db.query.messages.findFirst({
        where: and(eq(schema.messages.conversationId, conversationId), eq(schema.messages.role, "user")),
        orderBy: desc(schema.messages.createdAt),
        columns: { content: true },
      }),
      conv.assignedTo && conv.status === "human"
        ? db.query.users.findFirst({ where: eq(schema.users.id, conv.assignedTo), columns: { name: true } })
        : undefined,
    ]);
    const channelType = channel?.type ?? "web";
    const name = contact?.name || lead?.name || "Khách";
    const phone = contact?.phone || lead?.phone;
    const intent = conv.intent;
    const e = telegram.escapeHtml;

    return await sendGroupAlert({
      event: kind,
      intent,
      channelType,
      path: `/inbox?c=${conversationId}`,
      buttonText: "Mở hội thoại",
      render: ({ hidePhone }) => {
        const lines = [`${HEADINGS[kind]} · ${CHANNEL_LABELS[channelType]}`];
        lines.push(`👤 ${e(name)}${phone ? ` · ${hidePhone ? maskPhone(phone) : phone}` : ""}`);
        if (intent !== "unknown") lines.push(`🏷 ${INTENT_LABELS[intent]}`);
        lines.push(`💬 “${e(short(last?.content || "(không có nội dung)", 300))}”`);
        if (kind === "handoff" && reason) lines.push(`📌 Lý do: ${e(reason)}`);
        if (kind === "reminder") lines.push("Đã hơn 5 phút chưa có nhân viên nào tiếp nhận.");
        if (assignee) lines.push(`🙋 Đang xử lý: ${e(assignee.name)}`);
        return lines.join("\n");
      },
    });
  } catch (err) {
    console.error("[notify-groups] Lỗi khi báo hội thoại vào nhóm:", err);
    return 0;
  }
}

/** Gửi tin thử vào một nhóm (bỏ qua bộ lọc và trạng thái bật/tắt). */
export async function sendTestToGroup(groupId: string) {
  const [row] = await db
    .select({ group: schema.notifyGroups, channel: schema.channels })
    .from(schema.notifyGroups)
    .innerJoin(schema.channels, eq(schema.channels.id, schema.notifyGroups.channelId))
    .where(eq(schema.notifyGroups.id, groupId));
  if (!row) return { ok: false as const, error: "Không tìm thấy nhóm" };
  const { button, suffix } = link("/inbox", "Mở hộp thư");
  return sendToGroup(
    row.group,
    row.channel,
    `✅ <b>Tin thử từ Vinaduong CSKH</b>\nNhóm <b>${telegram.escapeHtml(row.group.title)}</b> đang nhận báo bình thường.${suffix}`,
    button,
  );
}
