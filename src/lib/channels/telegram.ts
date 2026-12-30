import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, TelegramConfig } from "./types";

const API = "https://api.telegram.org";

/** Lỗi Telegram trả về, kèm mã lỗi và chat id mới khi nhóm được nâng cấp thành siêu nhóm. */
export class TelegramError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly migrateToChatId?: string,
  ) {
    super(message);
  }
}

async function call<T>(token: string, method: string, body?: object): Promise<T> {
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as {
    ok: boolean;
    result?: T;
    description?: string;
    error_code?: number;
    parameters?: { migrate_to_chat_id?: number };
  };
  if (!json.ok) {
    if (res.status === 401 || res.status === 404) {
      throw new TelegramError("Bot token Telegram không hợp lệ", res.status);
    }
    const migrate = json.parameters?.migrate_to_chat_id;
    throw new TelegramError(
      `Telegram: ${json.description ?? `HTTP ${res.status}`}`,
      json.error_code ?? res.status,
      migrate != null ? String(migrate) : undefined,
    );
  }
  return json.result as T;
}

export async function getMe(token: string) {
  return call<{ id: number; username: string; first_name: string }>(token, "getMe");
}

/** Loại cập nhật bot cần nhận: tin nhắn và lượt bấm nút (Tiếp nhận) trong nhóm nhận báo. */
export const ALLOWED_UPDATES = ["message", "callback_query"];

/**
 * Đăng ký URL webhook với Telegram.
 * `dropPending`: bỏ các tin chưa giao (khi kết nối bot mới). Khi chỉ đăng ký lại thì giữ để không mất tin khách.
 */
export async function setWebhook(cfg: TelegramConfig, url: string, dropPending = true) {
  await call(cfg.botToken, "setWebhook", {
    url,
    secret_token: cfg.secretToken,
    allowed_updates: ALLOWED_UPDATES,
    drop_pending_updates: dropPending,
  });
}

export async function getWebhookInfo(token: string) {
  return call<{ url: string; pending_update_count: number; last_error_message?: string; allowed_updates?: string[] }>(
    token,
    "getWebhookInfo",
  );
}

/** Webhook đã trỏ đúng địa chỉ và nhận đủ loại cập nhật chưa (bot kết nối từ bản cũ chỉ nhận "message"). */
export function webhookUpToDate(info: { url: string; allowed_updates?: string[] }, expectedUrl: string) {
  // Không có allowed_updates nghĩa là nhận mặc định mọi loại, trong đó có callback_query.
  return info.url === expectedUrl && (!info.allowed_updates || ALLOWED_UPDATES.every((u) => info.allowed_updates!.includes(u)));
}

export async function deleteWebhook(token: string) {
  await call(token, "deleteWebhook");
}

export async function sendText(cfg: TelegramConfig, chatId: string, text: string) {
  await call(cfg.botToken, "sendMessage", { chat_id: chatId, text });
}

/** Nút bên dưới tin: mở đường dẫn (Telegram chỉ nhận https) hoặc gửi lại dữ liệu cho bot khi bấm. */
export type InlineButton = { text: string; url: string } | { text: string; data: string };

export type RichMessage = {
  /** Văn bản dạng HTML của Telegram (đã escape phần nội dung do khách nhập). */
  html: string;
  /** Chủ đề (topic) trong nhóm dạng diễn đàn. */
  threadId?: string;
  /** Một hàng nút bên dưới tin. */
  buttons?: InlineButton[];
};

function keyboard(buttons?: InlineButton[]) {
  // Mảng rỗng: gỡ hết nút (khi sửa tin).
  if (!buttons) return {};
  return {
    reply_markup: {
      inline_keyboard: buttons.length
        ? [buttons.map((b) => ("url" in b ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.data }))]
        : [],
    },
  };
}

/** Gửi tin có định dạng vào một chat (dùng cho nhóm nhận báo của nhân viên). Trả về id tin vừa gửi. */
export async function sendRich(cfg: TelegramConfig, chatId: string, msg: RichMessage) {
  const r = await call<{ message_id: number }>(cfg.botToken, "sendMessage", {
    chat_id: chatId,
    text: msg.html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(msg.threadId ? { message_thread_id: Number(msg.threadId) } : {}),
    ...keyboard(msg.buttons),
  });
  return { messageId: r.message_id };
}

/** Sửa nội dung và nút của một tin bot đã gửi. Bỏ qua lỗi "không có gì thay đổi". */
export async function editRich(cfg: TelegramConfig, chatId: string, messageId: number, html: string, buttons: InlineButton[]) {
  try {
    await call(cfg.botToken, "editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text: html,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...keyboard(buttons),
    });
  } catch (e) {
    if (e instanceof TelegramError && /message is not modified/i.test(e.message)) return;
    throw e;
  }
}

/** Trả lời lượt bấm nút: hiện chữ ngắn (hoặc hộp thoại) cho đúng người bấm. */
export async function answerCallback(cfg: TelegramConfig, callbackQueryId: string, text: string, showAlert = false) {
  await call(cfg.botToken, "answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text.slice(0, 200),
    show_alert: showAlert,
  }).catch(() => {});
}

/** Escape ký tự đặc biệt khi chèn nội dung vào tin dạng HTML của Telegram. */
export function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendTyping(cfg: TelegramConfig, chatId: string) {
  await call(cfg.botToken, "sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
}

export function verifyRequest(cfg: TelegramConfig, headers: Headers) {
  const got = headers.get("x-telegram-bot-api-secret-token") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(cfg.secretToken);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Update = {
  update_id: number;
  callback_query?: {
    id: string;
    from: { id: number; first_name?: string; last_name?: string; username?: string };
    data?: string;
    message?: { message_id: number; chat: { id: number } };
  };
  message?: {
    message_id: number;
    chat: { id: number; type: string; title?: string };
    message_thread_id?: number;
    is_topic_message?: boolean;
    from?: { id?: number; first_name?: string; last_name?: string; username?: string };
    text?: string;
    caption?: string;
  };
};

export function parseUpdate(body: unknown): IncomingMessage[] {
  const u = body as Update;
  const m = u.message;
  // Chỉ xử lý chat riêng (không trả lời trong nhóm).
  if (!m || m.chat.type !== "private") return [];
  const text = (m.text ?? m.caption ?? "").trim();
  const name = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || m.from?.username;
  const base = {
    externalUserId: String(m.chat.id),
    externalMessageId: String(m.message_id),
    profile: { name },
  };
  if (text === "/start" || text.startsWith("/start ")) return [{ ...base, text: "/start", isStart: true }];
  if (!text) return [{ ...base, text: "[Khách gửi ảnh/tệp/nhãn dán]" }];
  return [{ ...base, text }];
}

/**
 * Lệnh liên kết nơi nhận báo: `/lienket MÃ` (hoặc `/lienket@tenbot MÃ`) gửi trong nhóm,
 * hoặc gửi trong chat riêng với bot để một người nhận báo cho riêng mình.
 */
export type GroupLinkCommand = { chatId: string; threadId: string; title: string; code: string; isPrivate: boolean };

/**
 * Đọc lệnh `/lienket` trong nhóm hoặc chat riêng. Các tin khác trong nhóm bị bỏ qua (bot không trả lời khách trong nhóm);
 * tin khác trong chat riêng đi tiếp luồng trả lời khách. Lệnh gọi đích danh bot khác (`/lienket@botkhac`) bị bỏ qua.
 */
export function parseGroupLinkCommand(body: unknown, botUsername?: string): GroupLinkCommand | null {
  const m = (body as Update).message;
  if (!m) return null;
  const isPrivate = m.chat.type === "private";
  if (!isPrivate && m.chat.type !== "group" && m.chat.type !== "supergroup") return null;
  const match = (m.text ?? "").trim().match(/^\/lienket(?:@(\w+))?(?:\s+(\S+))?/i);
  if (!match) return null;
  if (match[1] && botUsername && match[1].toLowerCase() !== botUsername.toLowerCase()) return null;
  const person = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || m.from?.username || "Telegram";
  return {
    chatId: String(m.chat.id),
    threadId: !isPrivate && m.is_topic_message && m.message_thread_id ? String(m.message_thread_id) : "",
    title: isPrivate ? `Cá nhân: ${person}` : m.chat.title || "Nhóm Telegram",
    code: match[2] ?? "",
    isPrivate,
  };
}

/** Hỏi thống kê trong nhóm: lệnh `/thongke [kỳ]` hoặc tin nhắc tên bot (`@tenbot hôm qua bao nhiêu khách?`). */
export type StatsCommand = { chatId: string; threadId: string; text: string };

export function parseStatsCommand(body: unknown, botUsername?: string): StatsCommand | null {
  const m = (body as Update).message;
  if (!m || (m.chat.type !== "group" && m.chat.type !== "supergroup")) return null;
  const raw = (m.text ?? "").trim();
  let text: string | null = null;
  const cmd = raw.match(/^\/(?:thongke|stats)(?:@(\w+))?(?:\s+([\s\S]*))?$/i);
  if (cmd) {
    if (cmd[1] && botUsername && cmd[1].toLowerCase() !== botUsername.toLowerCase()) return null;
    text = cmd[2] ?? "";
  } else if (botUsername && !raw.startsWith("/")) {
    const mention = `@${botUsername}`.toLowerCase();
    if (raw.toLowerCase().includes(mention)) text = raw.replace(new RegExp(`@${botUsername}\\b`, "gi"), " ").trim();
  }
  if (text == null) return null;
  return {
    chatId: String(m.chat.id),
    threadId: m.is_topic_message && m.message_thread_id ? String(m.message_thread_id) : "",
    text,
  };
}

/** Menu lệnh hiện khi gõ "/" trong nhóm. */
export async function setGroupCommands(cfg: TelegramConfig) {
  await call(cfg.botToken, "setMyCommands", {
    scope: { type: "all_group_chats" },
    commands: [
      { command: "thongke", description: "Thống kê website và tin nhắn (vd: /thongke homqua, /thongke 7)" },
      { command: "lienket", description: "Liên kết nhóm nhận báo (kèm mã)" },
    ],
  });
}

/** Tên hiển thị của người dùng Telegram. */
function displayName(u?: { first_name?: string; last_name?: string; username?: string }) {
  return [u?.first_name, u?.last_name].filter(Boolean).join(" ") || (u?.username ? `@${u.username}` : "");
}

/** Nhân viên mở đường dẫn liên kết (t.me/bot?start=lk_MÃ): liên kết tài khoản Telegram với tài khoản quản trị. */
export type StaffLinkStart = { chatId: string; telegramUserId: string; name: string; token: string };

export const STAFF_LINK_PREFIX = "lk_";

export function parseStaffLinkStart(body: unknown): StaffLinkStart | null {
  const m = (body as Update).message;
  if (!m || m.chat.type !== "private" || !m.from) return null;
  const match = (m.text ?? "").trim().match(new RegExp(`^/start\\s+${STAFF_LINK_PREFIX}([A-Za-z0-9_-]{8,60})$`));
  if (!match) return null;
  if (m.from.id == null) return null;
  return { chatId: String(m.chat.id), telegramUserId: String(m.from.id), name: displayName(m.from), token: match[1]! };
}

/** Tin chữ trong chat riêng với bot (chưa chuẩn hoá như parseUpdate), dùng cho lệnh kết nối của thành viên. */
export function parsePrivateText(body: unknown): { chatId: string; name: string; text: string } | null {
  const m = (body as Update).message;
  if (!m || m.chat.type !== "private" || !m.text) return null;
  return { chatId: String(m.chat.id), name: displayName(m.from ?? {}), text: m.text.trim() };
}

/** Lượt bấm nút dưới tin bot gửi. */
export type CallbackQuery = {
  id: string;
  telegramUserId: string;
  name: string;
  data: string;
  chatId?: string;
  messageId?: number;
};

export function parseCallbackQuery(body: unknown): CallbackQuery | null {
  const q = (body as Update).callback_query;
  if (!q?.id || !q.data) return null;
  return {
    id: q.id,
    telegramUserId: String(q.from.id),
    name: displayName(q.from),
    data: q.data,
    chatId: q.message ? String(q.message.chat.id) : undefined,
    messageId: q.message?.message_id,
  };
}
