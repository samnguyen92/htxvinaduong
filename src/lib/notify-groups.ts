import "server-only";
import { randomInt } from "node:crypto";
import { and, desc, eq, gt, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { appUrl, readConfig, webhookUrl } from "@/lib/channels/store";
import * as telegram from "@/lib/channels/telegram";
import { CHANNEL_LABELS, type ChannelType, type TelegramConfig, type ZaloBotConfig } from "@/lib/channels/types";
import * as zaloBot from "@/lib/channels/zalo-bot";
import { INTENT_LABELS, type Intent, type NotifyEvent } from "@/lib/labels";

/**
 * Nhóm chat nhận báo (nhóm Telegram hoặc nhóm Zalo có Zalo Bot): khi bot chuyển khách cho nhân viên, nhắc lại,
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

export const LINK_CODE_INVALID =
  "❌ Mã liên kết không đúng hoặc đã hết hạn.\nQuản trị viên tạo mã mới trong <b>Cài đặt → Thông báo → Nhóm nhận báo</b>.";

/** Dùng mã liên kết để thêm (hoặc bật lại) một nhóm nhận báo. Trả về false khi mã sai / hết hạn. */
export async function linkGroup(channel: Channel, g: { chatId: string; threadId: string; title: string; code: string }) {
  const active = await getLinkCode();
  if (!active || g.code.toUpperCase() !== active.code) return false;
  await clearLinkCode();
  await db
    .insert(schema.notifyGroups)
    .values({ channelId: channel.id, chatId: g.chatId, threadId: g.threadId, title: g.title })
    .onConflictDoUpdate({
      target: [schema.notifyGroups.channelId, schema.notifyGroups.chatId, schema.notifyGroups.threadId],
      // Liên kết lại không kèm tên mới thì giữ tên cũ (nhóm Zalo không gửi tên nhóm).
      set: { ...(g.title ? { title: g.title } : {}), enabled: true, lastError: null },
    });
  return true;
}

/** Xử lý lệnh `/lienket MÃ` gửi trong một nhóm Telegram có bot của kênh, hoặc trong chat riêng với bot. */
export async function handleGroupLink(channel: Channel, cmd: telegram.GroupLinkCommand) {
  const cfg = readConfig(channel) as TelegramConfig;
  const reply = (html: string) =>
    telegram.sendRich(cfg, cmd.chatId, { html, threadId: cmd.threadId || undefined }).catch((e) => {
      console.error("[notify-groups] Không trả lời được trong nhóm:", e instanceof Error ? e.message : e);
    });

  if (!(await linkGroup(channel, cmd))) {
    await reply(LINK_CODE_INVALID);
    return;
  }
  if (cmd.isPrivate) {
    // Chat riêng: một người nhận báo cho mình (không có lệnh nhóm).
    await reply(
      "✅ Đã bật nhận báo riêng qua Telegram cho bạn.\n" +
        "Bạn sẽ nhận tin khi khách cần nhân viên, khách hoặc tài xế đăng ký trên website… " +
        "Chọn loại tin muốn nhận trong <b>Cài đặt → Thông báo</b> (dòng “" +
        telegram.escapeHtml(cmd.title) +
        "”).",
    );
    return;
  }
  await reply(
    `✅ Đã liên kết nhóm <b>${telegram.escapeHtml(cmd.title)}</b> với Vinaduong CSKH.\n` +
      "Nhóm sẽ nhận báo khi khách cần nhân viên. Quản trị viên chọn loại tin nhận trong <b>Cài đặt → Thông báo</b>.\n" +
      "Gõ /thongke để xem số liệu website và tin nhắn hôm nay.",
  );
  await telegram.setGroupCommands(cfg).catch(() => {});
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
  /** Hội thoại của tin báo: tin được lưu lại để sửa khi có người tiếp nhận. */
  conversationId?: string;
  /** Hiện nút "Tiếp nhận" (hội thoại chưa có nhân viên nhận). */
  takeable?: boolean;
};

/** Dữ liệu nút "Tiếp nhận" (callback_data của Telegram, tối đa 64 byte). */
export const TAKE_PREFIX = "take:";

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

/** Ghi lỗi gửi vào nhóm để hiện trong Cài đặt → Thông báo. */
async function recordGroupError(group: NotifyGroup, error: string, raw: string) {
  console.error(`[notify-groups] Gửi vào nhóm "${group.title}" thất bại:`, raw);
  await db
    .update(schema.notifyGroups)
    .set({ lastError: error })
    .where(eq(schema.notifyGroups.id, group.id))
    .catch(() => {});
  return { ok: false as const, error };
}

/**
 * Gửi vào nhóm Zalo: chữ thường (Zalo không có nút bấm, không sửa được tin đã gửi),
 * đường dẫn mở hội thoại ghi ở cuối tin. Mỗi tin tính vào hạn mức tin/tháng của Zalo Bot.
 */
async function sendToZaloGroup(group: NotifyGroup, channel: Channel, html: string, buttons: telegram.InlineButton[]) {
  const cfg = readConfig(channel) as ZaloBotConfig;
  const urls = buttons.flatMap((b) => ("url" in b ? [`🔗 ${b.text}: ${b.url}`] : []));
  try {
    await zaloBot.sendLong(cfg, group.chatId, [zaloBot.htmlToText(html), ...urls].join("\n"));
    await db
      .update(schema.notifyGroups)
      .set({ lastSentAt: new Date(), lastError: null })
      .where(eq(schema.notifyGroups.id, group.id));
    return { ok: true as const };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const error =
      e instanceof zaloBot.ZaloBotError && (e.code === 410 || e.code === 422)
        ? `Zalo không cho bot gửi vào nhóm này (${raw}). Kiểm tra bot còn trong nhóm; nhóm Zalo Bot đang thử nghiệm, có thể bot chỉ trả lời được khi có người nhắc tên.`
        : raw;
    return recordGroupError(group, error, raw);
  }
}

async function sendToGroup(
  group: NotifyGroup,
  channel: Channel,
  html: string,
  buttons: telegram.InlineButton[] = [],
  conversationId?: string,
) {
  if (channel.type === "zalo_bot") return sendToZaloGroup(group, channel, html, buttons);
  const cfg = readConfig(channel) as TelegramConfig;
  let chatId = group.chatId;
  const msg = { html, threadId: group.threadId || undefined, buttons: buttons.length ? buttons : undefined };
  try {
    let sent: { messageId: number };
    try {
      sent = await telegram.sendRich(cfg, chatId, msg);
    } catch (e) {
      // Nhóm thường được nâng cấp thành siêu nhóm thì đổi chat id: cập nhật rồi gửi lại.
      if (!(e instanceof telegram.TelegramError) || !e.migrateToChatId) throw e;
      chatId = e.migrateToChatId;
      await db
        .update(schema.notifyGroups)
        .set({ chatId })
        .where(eq(schema.notifyGroups.id, group.id))
        .catch(() => {});
      sent = await telegram.sendRich(cfg, chatId, msg);
    }
    await db
      .update(schema.notifyGroups)
      .set({ lastSentAt: new Date(), lastError: null })
      .where(eq(schema.notifyGroups.id, group.id));
    if (conversationId) {
      await db
        .insert(schema.notifyMessages)
        .values({ groupId: group.id, conversationId, chatId, messageId: sent.messageId, html })
        .catch((e) => console.error("[notify-groups] Không lưu được tin đã gửi:", e));
    }
    return { ok: true as const };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const error = /kicked|not a member|chat not found|bot was blocked/i.test(raw)
      ? `Bot không còn ở trong nhóm (${raw}). Thêm lại bot vào nhóm rồi liên kết lại.`
      : /not enough rights|have no rights/i.test(raw)
        ? `Bot không có quyền gửi tin trong nhóm (${raw}).`
        : raw;
    return recordGroupError(group, error, raw);
  }
}

/** Nút mở trang quản trị. Telegram chỉ nhận nút https, khi chạy trên máy thì ghi đường dẫn vào tin. */
function link(path: string, text: string): { buttons: telegram.InlineButton[]; suffix: string } {
  const url = `${appUrl()}${path}`;
  return url.startsWith("https://") ? { buttons: [{ text, url }], suffix: "" } : { buttons: [], suffix: `\n🔗 ${url}` };
}

async function loadGroups() {
  return db
    .select({ group: schema.notifyGroups, channel: schema.channels })
    .from(schema.notifyGroups)
    .innerJoin(schema.channels, eq(schema.channels.id, schema.notifyGroups.channelId))
    .where(and(eq(schema.notifyGroups.enabled, true), inArray(schema.channels.type, ["telegram", "zalo_bot"])));
}

/** Gửi tin báo vào mọi nhóm có bộ lọc khớp. Không ném lỗi. */
export async function sendGroupAlert(alert: GroupAlert) {
  try {
    const targets = (await loadGroups()).filter(({ group }) => matches(group, alert));
    const { buttons, suffix } = link(alert.path, alert.buttonText);
    const all: telegram.InlineButton[] =
      alert.takeable && alert.conversationId
        ? [{ text: "✋ Tiếp nhận", data: `${TAKE_PREFIX}${alert.conversationId}` }, ...buttons]
        : buttons;
    // Zalo không có nút: ghi đường dẫn https vào cuối tin (trên máy dev đã nằm trong `suffix`).
    await Promise.all(
      targets.map(({ group, channel }) =>
        channel.type === "zalo_bot"
          ? sendToGroup(group, channel, alert.render({ hidePhone: group.hidePhone }) + suffix, buttons)
          : sendToGroup(group, channel, alert.render({ hidePhone: group.hidePhone }) + suffix, all, alert.conversationId),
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

const HEADINGS: Record<Exclude<NotifyEvent, "web_lead" | "driver_signup" | "member_signup" | "trip_update" | "partner_offer">, string> = {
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
  kind: Exclude<NotifyEvent, "web_lead" | "driver_signup" | "member_signup" | "trip_update" | "partner_offer">,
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
      conversationId,
      takeable: conv.status === "waiting" || conv.status === "bot",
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
  const { buttons, suffix } = link("/inbox", "Mở hộp thư");
  return sendToGroup(
    row.group,
    row.channel,
    `✅ <b>Tin thử từ Vinaduong CSKH</b>\nNhóm <b>${telegram.escapeHtml(row.group.title)}</b> đang nhận báo bình thường.${suffix}`,
    buttons,
  );
}

// ---------- Cập nhật tin đã gửi khi hội thoại đổi trạng thái ----------

/** Chỉ sửa tin gửi trong khoảng này (tin cũ hơn không còn ai xem). */
const SYNC_WINDOW_MS = 3 * 24 * 3600_000;

/**
 * Sửa các tin báo đã gửi vào nhóm về một hội thoại cho khớp trạng thái hiện tại:
 * đã có người tiếp nhận / để bot xử lý / đã đóng thì gỡ nút "Tiếp nhận" và ghi rõ ai làm.
 * `actorName`: người vừa đổi trạng thái (để ghi "để bot xử lý" / "đóng" bởi ai). Không ném lỗi.
 */
export async function syncGroupMessages(conversationId: string, actorName?: string) {
  try {
    const conv = await db.query.conversations.findFirst({
      where: eq(schema.conversations.id, conversationId),
      columns: { status: true, assignedTo: true },
    });
    if (!conv || conv.status === "waiting") return;
    const assignee =
      conv.status === "human" && conv.assignedTo
        ? await db.query.users.findFirst({ where: eq(schema.users.id, conv.assignedTo), columns: { name: true } })
        : undefined;
    const state = conv.status === "human" ? `human:${conv.assignedTo ?? ""}` : conv.status;
    const time = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });
    const by = actorName ? ` (${telegram.escapeHtml(actorName)})` : "";
    const line =
      conv.status === "human"
        ? `✅ <b>${telegram.escapeHtml(assignee?.name ?? actorName ?? "Nhân viên")}</b> đã tiếp nhận lúc ${time}`
        : conv.status === "bot"
          ? `🤖 Đã để bot tiếp tục xử lý lúc ${time}${by}`
          : `☑️ Hội thoại đã đóng lúc ${time}${by}`;

    const rows = await db
      .select({ msg: schema.notifyMessages, channel: schema.channels })
      .from(schema.notifyMessages)
      .innerJoin(schema.notifyGroups, eq(schema.notifyGroups.id, schema.notifyMessages.groupId))
      .innerJoin(schema.channels, eq(schema.channels.id, schema.notifyGroups.channelId))
      .where(
        and(
          eq(schema.notifyMessages.conversationId, conversationId),
          ne(schema.notifyMessages.state, state),
          eq(schema.channels.type, "telegram"),
          gt(schema.notifyMessages.createdAt, new Date(Date.now() - SYNC_WINDOW_MS)),
        ),
      );
    if (!rows.length) return;
    const { buttons } = link(`/inbox?c=${conversationId}`, "Mở hội thoại");
    await Promise.all(
      rows.map(async ({ msg, channel }) => {
        try {
          const cfg = readConfig(channel) as TelegramConfig;
          await telegram.editRich(cfg, msg.chatId, msg.messageId, `${msg.html}\n\n${line}`, buttons);
          await db.update(schema.notifyMessages).set({ state }).where(eq(schema.notifyMessages.id, msg.id));
        } catch (e) {
          console.error("[notify-groups] Không sửa được tin trong nhóm:", e instanceof Error ? e.message : e);
        }
      }),
    );
  } catch (e) {
    console.error("[notify-groups] Lỗi khi cập nhật tin trong nhóm:", e);
  }
}

// ---------- Webhook ----------

/** Đảm bảo webhook của bot nhận cả lượt bấm nút (bot kết nối từ bản cũ chỉ nhận tin nhắn). Không ném lỗi. */
export async function ensureTelegramWebhook(channel: Channel) {
  try {
    const cfg = readConfig(channel) as TelegramConfig;
    const expected = webhookUrl("telegram", channel.webhookKey);
    const info = await telegram.getWebhookInfo(cfg.botToken);
    // Chỉ sửa loại cập nhật; địa chỉ sai thì để mục Kênh kết nối xử lý (tránh trỏ webhook về máy dev).
    if (info.url === expected && !telegram.webhookUpToDate(info, expected)) {
      await telegram.setWebhook(cfg, expected, false);
    }
    // Menu lệnh trong nhóm (/thongke, /lienket) cho các nhóm đã liên kết từ trước.
    await telegram.setGroupCommands(cfg);
  } catch (e) {
    console.error("[notify-groups] Không kiểm tra được webhook Telegram:", e instanceof Error ? e.message : e);
  }
}
