import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { FacebookConfig, IncomingMessage } from "./types";

const GRAPH = "https://graph.facebook.com/v23.0";

async function graph<T>(path: string, token: string, init?: { method?: string; body?: object }): Promise<T> {
  const url = new URL(`${GRAPH}${path}`);
  url.searchParams.set("access_token", token);
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as T & { error?: { message: string; code: number } };
  if (json.error) {
    if (json.error.code === 190) throw new Error("Page Access Token không hợp lệ hoặc đã hết hạn");
    throw new Error(`Facebook: ${json.error.message}`);
  }
  return json;
}

/** Kiểm tra token và lấy thông tin trang. */
export async function getPage(cfg: Pick<FacebookConfig, "pageAccessToken">) {
  return graph<{ id: string; name: string }>("/me?fields=id,name", cfg.pageAccessToken);
}

/** Đăng ký trang nhận sự kiện tin nhắn từ ứng dụng. */
export async function subscribePage(cfg: FacebookConfig) {
  await graph(`/${cfg.pageId}/subscribed_apps?subscribed_fields=messages,messaging_postbacks`, cfg.pageAccessToken, {
    method: "POST",
  });
}

export async function sendText(cfg: FacebookConfig, psid: string, text: string) {
  await graph("/me/messages", cfg.pageAccessToken, {
    method: "POST",
    body: { recipient: { id: psid }, messaging_type: "RESPONSE", message: { text } },
  });
}

export async function sendTyping(cfg: FacebookConfig, psid: string) {
  await graph("/me/messages", cfg.pageAccessToken, {
    method: "POST",
    body: { recipient: { id: psid }, sender_action: "typing_on" },
  }).catch(() => {});
}

export async function getProfile(cfg: FacebookConfig, psid: string) {
  try {
    const p = await graph<{ first_name?: string; last_name?: string; profile_pic?: string }>(
      `/${psid}?fields=first_name,last_name,profile_pic`,
      cfg.pageAccessToken,
    );
    return { name: [p.last_name, p.first_name].filter(Boolean).join(" ") || undefined, avatarUrl: p.profile_pic };
  } catch {
    return undefined;
  }
}

/** Header X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(appSecret, rawBody). */
export function verifySignature(cfg: FacebookConfig, rawBody: string, header: string | null) {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", cfg.appSecret).update(rawBody).digest("hex");
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type WebhookBody = {
  object: string;
  entry?: {
    id: string;
    messaging?: {
      sender: { id: string };
      recipient: { id: string };
      message?: { mid: string; text?: string; is_echo?: boolean; attachments?: unknown[] };
      postback?: { mid?: string; payload?: string; title?: string };
    }[];
  }[];
};

export function parseWebhook(body: unknown, cfg: FacebookConfig): IncomingMessage[] {
  const b = body as WebhookBody;
  if (b.object !== "page") return [];
  const out: IncomingMessage[] = [];
  for (const entry of b.entry ?? []) {
    if (entry.id !== cfg.pageId) continue;
    for (const ev of entry.messaging ?? []) {
      // Bỏ qua tin nhắn do chính trang gửi (echo).
      if (ev.message?.is_echo || ev.sender.id === cfg.pageId) continue;
      if (ev.message) {
        const text = ev.message.text?.trim() || (ev.message.attachments?.length ? "[Khách gửi ảnh/tệp]" : "");
        if (text) out.push({ externalUserId: ev.sender.id, externalMessageId: ev.message.mid, text });
      } else if (ev.postback) {
        // Nút "Bắt đầu" trên Messenger.
        out.push({
          externalUserId: ev.sender.id,
          externalMessageId: ev.postback.mid,
          text: ev.postback.title || "Bắt đầu",
          isStart: ev.postback.payload === "GET_STARTED",
        });
      }
    }
  }
  return out;
}
