import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, TelegramConfig } from "./types";

const API = "https://api.telegram.org";

async function call<T>(token: string, method: string, body?: object): Promise<T> {
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!json.ok) {
    if (res.status === 401 || res.status === 404) throw new Error("Bot token Telegram không hợp lệ");
    throw new Error(`Telegram: ${json.description ?? `HTTP ${res.status}`}`);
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
    chat: { id: number; type: string };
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
