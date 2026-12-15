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

/** Đăng ký URL webhook với Telegram. */
export async function setWebhook(cfg: TelegramConfig, url: string) {
  await call(cfg.botToken, "setWebhook", {
    url,
    secret_token: cfg.secretToken,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
}

export async function getWebhookInfo(token: string) {
  return call<{ url: string; pending_update_count: number; last_error_message?: string }>(token, "getWebhookInfo");
}

export async function deleteWebhook(token: string) {
  await call(token, "deleteWebhook");
}

export async function sendText(cfg: TelegramConfig, chatId: string, text: string) {
  await call(cfg.botToken, "sendMessage", { chat_id: chatId, text });
}

export type RichMessage = {
  /** Văn bản dạng HTML của Telegram (đã escape phần nội dung do khách nhập). */
  html: string;
  /** Chủ đề (topic) trong nhóm dạng diễn đàn. */
  threadId?: string;
  /** Nút mở đường dẫn bên dưới tin (Telegram chỉ nhận https). */
  button?: { text: string; url: string };
};

/** Gửi tin có định dạng vào một chat (dùng cho nhóm nhận báo của nhân viên). */
export async function sendRich(cfg: TelegramConfig, chatId: string, msg: RichMessage) {
  await call(cfg.botToken, "sendMessage", {
    chat_id: chatId,
    text: msg.html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(msg.threadId ? { message_thread_id: Number(msg.threadId) } : {}),
    ...(msg.button ? { reply_markup: { inline_keyboard: [[{ text: msg.button.text, url: msg.button.url }]] } } : {}),
  });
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
  message?: {
    message_id: number;
    chat: { id: number; type: string; title?: string };
    message_thread_id?: number;
    is_topic_message?: boolean;
    from?: { first_name?: string; last_name?: string; username?: string };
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

/** Lệnh liên kết nhóm nhận báo: `/lienket MÃ` (hoặc `/lienket@tenbot MÃ`) gửi trong nhóm. */
export type GroupLinkCommand = { chatId: string; threadId: string; title: string; code: string };

/**
 * Đọc lệnh `/lienket` trong nhóm. Các tin khác trong nhóm bị bỏ qua (bot không trả lời khách trong nhóm).
 * Lệnh gọi đích danh bot khác (`/lienket@botkhac`) cũng bị bỏ qua.
 */
export function parseGroupLinkCommand(body: unknown, botUsername?: string): GroupLinkCommand | null {
  const m = (body as Update).message;
  if (!m || (m.chat.type !== "group" && m.chat.type !== "supergroup")) return null;
  const match = (m.text ?? "").trim().match(/^\/lienket(?:@(\w+))?(?:\s+(\S+))?/i);
  if (!match) return null;
  if (match[1] && botUsername && match[1].toLowerCase() !== botUsername.toLowerCase()) return null;
  return {
    chatId: String(m.chat.id),
    threadId: m.is_topic_message && m.message_thread_id ? String(m.message_thread_id) : "",
    title: m.chat.title || "Nhóm Telegram",
    code: match[2] ?? "",
  };
}
