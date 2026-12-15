import "server-only";
import { createSign } from "node:crypto";
import type { ServiceAccount } from "./config";

/**
 * Gọi Google Analytics Data API (GA4) và Search Console API bằng tài khoản dịch vụ,
 * không cần thư viện googleapis: tự ký JWT (RS256) để lấy access token.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GA_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
export const SC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

export class GoogleApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const tokens = new Map<string, { token: string; exp: number }>();

async function accessToken(sa: ServiceAccount, scope: string) {
  const cacheKey = `${sa.client_email} ${scope}`;
  const hit = tokens.get(cacheKey);
  if (hit && hit.exp > Date.now() + 60_000) return hit.token;

  const iat = Math.floor(Date.now() / 1000);
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({ iss: sa.client_email, scope, aud: TOKEN_URL, iat, exp: iat + 3600 })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new GoogleApiError(
      `Google không cấp quyền cho tài khoản dịch vụ (${json.error_description || json.error || `HTTP ${res.status}`}). Kiểm tra lại tệp khoá JSON.`,
      res.status,
    );
  }
  tokens.set(cacheKey, { token: json.access_token, exp: Date.now() + (json.expires_in ?? 3600) * 1000 });
  return json.access_token;
}

async function post<T>(sa: ServiceAccount, scope: string, url: string, body: object, service: string): Promise<T> {
  const token = await accessToken(sa, scope);
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; status?: string } };
  if (!res.ok) {
    const msg = json.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 403) {
      throw new GoogleApiError(
        `${service}: tài khoản dịch vụ ${sa.client_email} chưa được cấp quyền xem (${msg})`,
        403,
      );
    }
    if (res.status === 404) throw new GoogleApiError(`${service}: không tìm thấy (${msg}). Kiểm tra lại ID / địa chỉ đã nhập.`, 404);
    throw new GoogleApiError(`${service}: ${msg}`, res.status);
  }
  return json;
}

// ---------- Google Analytics 4 ----------

export type GaReportRequest = {
  dateRanges?: { startDate: string; endDate: string }[];
  dimensions?: { name: string }[];
  metrics: { name: string }[];
  orderBys?: object[];
  limit?: number;
  dimensionFilter?: object;
};

export type GaRow = { dims: string[]; values: number[] };

type GaResponse = {
  rows?: { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }[];
};

function gaRows(r: GaResponse): GaRow[] {
  return (r.rows ?? []).map((row) => ({
    dims: (row.dimensionValues ?? []).map((d) => d.value),
    values: (row.metricValues ?? []).map((m) => Number(m.value) || 0),
  }));
}

export async function gaRunReport(sa: ServiceAccount, propertyId: string, req: GaReportRequest) {
  const r = await post<GaResponse>(
    sa,
    GA_SCOPE,
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    req,
    "Google Analytics",
  );
  return gaRows(r);
}

/** Số người đang xem website (30 phút gần nhất). */
export async function gaRealtimeUsers(sa: ServiceAccount, propertyId: string) {
  const r = await post<GaResponse>(
    sa,
    GA_SCOPE,
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runRealtimeReport`,
    { metrics: [{ name: "activeUsers" }] },
    "Google Analytics",
  );
  return gaRows(r)[0]?.values[0] ?? 0;
}

// ---------- Search Console ----------

export type ScRow = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };

export async function scQuery(
  sa: ServiceAccount,
  site: string,
  body: { startDate: string; endDate: string; dimensions?: string[]; rowLimit?: number },
) {
  const r = await post<{ rows?: ScRow[] }>(
    sa,
    SC_SCOPE,
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`,
    { ...body, dataState: "all" },
    "Search Console",
  );
  return r.rows ?? [];
}
