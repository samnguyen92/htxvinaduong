import "server-only";
import { timingSafeEqual } from "node:crypto";
import { splitMessage } from "./store";
import type { IncomingMessage, ZaloBotConfig } from "./types";

/**
 * Zalo Bot Platform (tạo bot bằng "Zalo Bot Creator" trên tài khoản Zalo cá nhân, không cần OA).
 * API giống Telegram: https://bot-api.zaloplatforms.com/bot<TOKEN>/<method>. Tài liệu: https://bot.zapps.me/docs
 */
const API = "https://bot-api.zaloplatforms.com";

/** Mã lỗi Zalo Bot trả về, kèm giải thích tiếng Việt cho các lỗi hay gặp. */
const ERRORS: Record<number, string> = {
  401: "Bot token Zalo không hợp lệ hoặc đã bị đặt lại",
  410: "Mã người nhận (chat_id) không hợp lệ",
  422: "Bot không được phép gửi tin cho người này (khách cần nhắn cho bot trước)",
  423: "Nội dung có từ ngữ bị Zalo chặn",
  426: "Đã hết lượt kiểm tra webhook trong ngày, thử lại vào ngày mai",
  429: "Bot đã dùng hết số tin nhắn miễn phí trong tháng (gói Basic: 3.000 tin/tháng)",
  503: "Zalo Bot đang bảo trì, thử lại sau",
};

export class ZaloBotError extends Error {
  constructor(
    message: string,
    readonly code: number,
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
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    result?: T;
    description?: string;
    error_code?: number;
  } | null;
  if (!json?.ok) {
    const code = json?.error_code ?? res.status;
    // Sai đường dẫn (404) khi gọi với token sai định dạng cũng coi là token hỏng.
    const known = ERRORS[code] ?? (res.status === 401 || res.status === 404 ? ERRORS[401] : undefined);
    throw new ZaloBotError(known ?? `Zalo Bot: ${json?.description ?? `HTTP ${res.status}`}`, code);
  }
  return json.result as T;
}

export type BotInfo = { id: string; account_name: string; account_type?: string; can_join_groups?: boolean };

export async function getMe(token: string) {
  return call<BotInfo>(token, "getMe");
}

export type WebhookVerification = { ok: boolean; outcome?: string; hint?: string };

/** Giải thích kết quả Zalo gọi thử webhook ngay sau khi đăng ký. */
export function describeVerification(v?: WebhookVerification) {
  if (!v || v.ok) return null;
  const why: Record<string, string> = {
    "webhook.http.403": "hệ thống từ chối (sai mã bí mật hoặc tường lửa chặn)",
    "webhook.http.404": "không tìm thấy địa chỉ webhook",
    "webhook.http.5xx": "hệ thống báo lỗi máy chủ",
    "webhook.http.other": "địa chỉ trả về chuyển hướng hoặc mã lạ (cần đúng địa chỉ cuối, không chuyển hướng)",
    "webhook.err.tls": "chứng chỉ HTTPS không hợp lệ",
    "webhook.err.unreachable": "Zalo không truy cập được địa chỉ webhook",
  };
  return `Zalo gọi thử webhook không thành công: ${why[v.outcome ?? ""] ?? v.hint ?? v.outcome ?? "không rõ lý do"}`;
}

/** Đăng ký URL webhook. Zalo gọi thử ngay địa chỉ này và trả kết quả trong `verification`. */
export async function setWebhook(cfg: ZaloBotConfig, url: string) {
  const r = await call<{ url: string; verification?: WebhookVerification }>(cfg.botToken, "setWebhook", {
    url,
    secret_token: cfg.secretToken,
  });
  return r.verification;
}

export async function getWebhookInfo(token: string) {
  return call<{ url: string; updated_at?: number }>(token, "getWebhookInfo");
}

export async function deleteWebhook(token: string) {
  await call(token, "deleteWebhook");
}

export async function sendText(cfg: ZaloBotConfig, chatId: string, text: string) {
  await call(cfg.botToken, "sendMessage", { chat_id: chatId, text });
}

/** Gửi tin dài (tự chia đoạn theo giới hạn 2.000 ký tự của Zalo). */
export async function sendLong(cfg: ZaloBotConfig, chatId: string, text: string) {
  for (const part of splitMessage(text, 1900)) await sendText(cfg, chatId, part);
}

/**
 * Chuyển nội dung HTML kiểu Telegram (tin báo, thống kê) thành chữ thường cho Zalo:
 * bỏ thẻ, trả lại ký tự đã escape.
 */
export function htmlToText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

export async function sendTyping(cfg: ZaloBotConfig, chatId: string) {
  await call(cfg.botToken, "sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
}

export function verifyRequest(cfg: ZaloBotConfig, headers: Headers) {
  const got = headers.get("x-bot-api-secret-token") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(cfg.secretToken);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Update = {
  event_name?: string;
  message?: {
    message_id?: string;
    date?: number;
    message_type?: string;
    from?: { id?: string; display_name?: string; is_bot?: boolean };
    chat?: { id?: string; chat_type?: string };
    text?: string;
    caption?: string;
    photo_url?: string;
    file_name?: string;
    link_url?: string;
  };
};

/** Nội dung thay thế cho tin không phải chữ (bot vẫn trả lời, nhân viên thấy khách đã gửi gì). */
function placeholder(u: Update): string {
  const m = u.message!;
  const caption = (m.caption ?? "").trim();
  switch (u.event_name) {
    case "message.image.received":
      return caption ? `[Khách gửi ảnh] ${caption}` : "[Khách gửi ảnh]";
    case "message.sticker.received":
      return "[Khách gửi nhãn dán]";
    case "message.voice.received":
      return "[Khách gửi tin nhắn thoại]";
    case "message.file.received":
      return m.file_name ? `[Khách gửi tệp: ${m.file_name}]` : "[Khách gửi tệp]";
    case "message.link.received":
      return [caption, m.link_url].filter(Boolean).join(" ") || "[Khách gửi đường dẫn]";
    default:
      return "[Khách gửi nội dung bot không đọc được]";
  }
}

function unwrap(body: unknown): Update | undefined {
  if (!body || typeof body !== "object") return undefined;
  // getUpdates bọc trong { ok, result }, webhook gửi thẳng; nhận cả hai.
  return ("event_name" in body ? body : (body as { result?: unknown }).result) as Update | undefined;
}

function isGroup(u?: Update) {
  const t = u?.message?.chat?.chat_type;
  return !!t && t.toUpperCase() !== "PRIVATE";
}

/**
 * Tin trong nhóm Zalo. Zalo chỉ gửi cho bot khi có người nhắc tên bot (@Bot…) hoặc trả lời tin của bot,
 * nên mọi tin ở đây đều là nói với bot. Dùng để liên kết nhóm nhận báo và hỏi thống kê.
 */
export type GroupMessage = { chatId: string; text: string; senderName: string };

export function parseGroupMessage(body: unknown): GroupMessage | null {
  const u = unwrap(body);
  const m = u?.message;
  if (!u || !m?.chat?.id || m.from?.is_bot || !isGroup(u)) return null;
  const text = (u.event_name === "message.text.received" ? m.text : m.caption) ?? "";
  if (!text.trim()) return null;
  return { chatId: String(m.chat.id), text: text.normalize("NFC").trim(), senderName: m.from?.display_name ?? "" };
}

/** Lệnh liên kết nhóm: "lienket MÃ" (hoặc "liên kết MÃ"), có thể kèm tên nhóm phía sau. */
export function parseGroupLink(text: string): { code: string; title: string } | null {
  const m = text.match(/(?:^|[\s/])li[eêế]n\s*k[eếê]t\s+([A-Za-z0-9]{6})(?:\s+(.+))?$/iu);
  if (!m) return null;
  return { code: m[1]!.toUpperCase(), title: (m[2] ?? "").trim().slice(0, 80) };
}

export function parseUpdate(body: unknown): IncomingMessage[] {
  const u = unwrap(body);
  const m = u?.message;
  if (!u?.event_name?.startsWith("message.") || !m?.chat?.id || m.from?.is_bot) return [];
  // Chỉ trả lời chat riêng (nhóm Zalo Bot đang thử nghiệm, bot chỉ nhận tin khi được nhắc tên).
  if (m.chat.chat_type && m.chat.chat_type.toUpperCase() !== "PRIVATE") return [];
  const text = u.event_name === "message.text.received" ? (m.text ?? "").trim() : "";
  return [
    {
      externalUserId: String(m.chat.id),
      externalMessageId: m.message_id ? String(m.message_id) : undefined,
      profile: { name: m.from?.display_name || undefined },
      text: text || placeholder(u),
    },
  ];
}
