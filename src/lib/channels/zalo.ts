import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { updateConfig } from "./store";
import type { IncomingMessage, ZaloConfig } from "./types";

const OAUTH = "https://oauth.zaloapp.com/v4/oa";
const OPENAPI = "https://openapi.zalo.me";

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: string | number;
  error?: number;
  error_name?: string;
  error_description?: string;
  message?: string;
};

async function tokenRequest(cfg: ZaloConfig, form: Record<string, string>) {
  const res = await fetch(`${OAUTH}/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", secret_key: cfg.appSecret },
    body: new URLSearchParams({ app_id: cfg.appId, ...form }).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as TokenResponse;
  if (!json.access_token) {
    throw new Error(`Zalo: ${json.error_description || json.message || json.error_name || "không lấy được access token"}`);
  }
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    // Access token Zalo OA sống khoảng 25 giờ; trừ hao 10 phút.
    accessTokenExpiresAt: Date.now() + (Number(json.expires_in) || 90_000) * 1000 - 10 * 60_000,
  };
}

// ---------- OAuth (PKCE) ----------

export function createPkce() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function permissionUrl(cfg: ZaloConfig, redirectUri: string, challenge: string, state: string) {
  const u = new URL(`${OAUTH}/permission`);
  u.searchParams.set("app_id", cfg.appId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("code_challenge", challenge);
  u.searchParams.set("state", state);
  return u.toString();
}

export async function exchangeCode(cfg: ZaloConfig, code: string, codeVerifier: string) {
  return tokenRequest(cfg, { code, grant_type: "authorization_code", code_verifier: codeVerifier });
}

export async function refreshTokens(cfg: ZaloConfig) {
  if (!cfg.refreshToken) throw new Error("Chưa có refresh token, hãy bấm Kết nối với Zalo");
  return tokenRequest(cfg, { refresh_token: cfg.refreshToken, grant_type: "refresh_token" });
}

/**
 * Trả về access token còn hạn; tự làm mới nếu sắp hết hạn.
 * Refresh token của Zalo chỉ dùng được một lần nên luôn lưu cặp token mới ngay.
 */
export async function getAccessToken(channelId: string, cfg: ZaloConfig): Promise<string> {
  if (cfg.accessToken && cfg.accessTokenExpiresAt && cfg.accessTokenExpiresAt > Date.now()) {
    return cfg.accessToken;
  }
  const t = await refreshTokens(cfg);
  await updateConfig<"zalo">(channelId, {
    accessToken: t.accessToken,
    refreshToken: t.refreshToken ?? cfg.refreshToken,
    accessTokenExpiresAt: t.accessTokenExpiresAt,
  });
  return t.accessToken;
}

// ---------- OpenAPI ----------

async function openapi<T>(path: string, token: string, init?: { method?: string; body?: object }) {
  const res = await fetch(`${OPENAPI}${path}`, {
    method: init?.method ?? "GET",
    headers: { access_token: token, ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as { error: number; message: string; data?: T };
  if (json.error !== 0) throw new Error(`Zalo (${json.error}): ${json.message}`);
  return json.data as T;
}

export async function getOaInfo(token: string) {
  return openapi<{ oa_id: string; name: string; avatar?: string }>("/v2.0/oa/getoa", token);
}

export async function sendText(token: string, userId: string, text: string) {
  await openapi("/v3.0/oa/message/cs", token, {
    method: "POST",
    body: { recipient: { user_id: userId }, message: { text } },
  });
}

export async function getProfile(token: string, userId: string) {
  try {
    const d = await openapi<{ display_name?: string; avatar?: string }>(
      `/v3.0/oa/user/detail?data=${encodeURIComponent(JSON.stringify({ user_id: userId }))}`,
      token,
    );
    return { name: d.display_name, avatarUrl: d.avatar };
  } catch {
    return undefined;
  }
}

// ---------- Webhook ----------

/**
 * Chữ ký webhook Zalo: header X-ZEvent-Signature = "mac=" + sha256(appId + rawBody + timestamp + oaSecretKey).
 * Nếu chưa nhập OA Secret Key thì chỉ kiểm tra app_id.
 * LƯU Ý: công thức theo tài liệu cộng đồng, cần xác nhận lại với webhook thật.
 */
export function verifySignature(cfg: ZaloConfig, rawBody: string, body: { app_id?: string; timestamp?: string | number }, header: string | null) {
  if (String(body.app_id ?? "") !== cfg.appId) return false;
  if (!cfg.oaSecretKey) return true;
  if (!header) return false;
  const got = header.replace(/^mac=/, "");
  const expected = createHash("sha256")
    .update(`${cfg.appId}${rawBody}${body.timestamp ?? ""}${cfg.oaSecretKey}`)
    .digest("hex");
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type ZaloEvent = {
  app_id: string;
  event_name: string;
  sender?: { id: string };
  recipient?: { id: string };
  message?: { msg_id?: string; text?: string };
  follower?: { id: string };
  timestamp?: string;
};

export function parseWebhook(body: unknown): IncomingMessage[] {
  const e = body as ZaloEvent;
  if (e.event_name === "follow" && e.follower?.id) {
    return [{ externalUserId: e.follower.id, text: "[Khách vừa quan tâm OA]", isStart: true }];
  }
  if (!e.event_name?.startsWith("user_send_") || !e.sender?.id) return [];
  const text =
    e.event_name === "user_send_text" ? (e.message?.text ?? "").trim() : "[Khách gửi ảnh/tệp/nhãn dán]";
  if (!text) return [];
  return [{ externalUserId: e.sender.id, externalMessageId: e.message?.msg_id, text }];
}
