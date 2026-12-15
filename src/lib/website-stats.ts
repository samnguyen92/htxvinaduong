import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { ChannelType } from "@/lib/channels/types";
import { gaRealtimeUsers, gaRunReport, scQuery } from "@/lib/google/api";
import { getGoogleConfig, type ServiceAccount } from "@/lib/google/config";
import { addDays, previousPeriod, TZ, type Period } from "@/lib/periods";

/**
 * Số liệu website cho trang Thống kê website và lệnh /thongke trong nhóm Telegram:
 * - Google Analytics 4 (người truy cập, lượt xem, nguồn, trang xem nhiều, bấm gọi / Zalo);
 * - Search Console (lượt nhấp, lượt hiển thị trên Google, từ khoá);
 * - số liệu chat và đăng ký tư vấn lấy từ CSDL của hệ thống.
 * Kết quả Google được nhớ 10 phút để không gọi API quá nhiều.
 */

export type Section<T> = { status: "off"; reason: string } | { status: "error"; error: string } | { status: "ok"; data: T };

const TTL_MS = 10 * 60_000;
const memo = new Map<string, { at: number; value: unknown }>();

async function remember<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const value = await fn();
  memo.set(key, { at: Date.now(), value });
  if (memo.size > 200) memo.delete(memo.keys().next().value!);
  return value;
}

async function section<T>(fn: () => Promise<T>): Promise<Section<T>> {
  try {
    return { status: "ok", data: await fn() };
  } catch (e) {
    console.error("[website-stats]", e instanceof Error ? e.message : e);
    return { status: "error", error: e instanceof Error ? e.message : "Lỗi không xác định" };
  }
}

// ---------- Google Analytics ----------

/** Sự kiện bấm gọi / Zalo do mã theo dõi trên website gửi lên (xem google-analytics.tsx). */
export const CLICK_EVENTS = { click_call: "Bấm gọi", click_zalo: "Bấm Zalo", open_chat: "Mở khung chat" } as const;

const CHANNEL_GROUP_LABELS: Record<string, string> = {
  "Organic Search": "Tìm kiếm Google (tự nhiên)",
  Direct: "Truy cập trực tiếp",
  "Organic Social": "Mạng xã hội",
  Referral: "Trang web khác dẫn tới",
  "Paid Search": "Quảng cáo tìm kiếm",
  "Paid Social": "Quảng cáo mạng xã hội",
  Display: "Quảng cáo hiển thị",
  Email: "Email",
  "Organic Video": "Video",
  "Organic Maps": "Google Maps",
  "Cross-network": "Quảng cáo đa kênh",
  Unassigned: "Chưa xác định",
};

const DEVICE_LABELS: Record<string, string> = { mobile: "Điện thoại", desktop: "Máy tính", tablet: "Máy tính bảng" };

export type GaTotals = { users: number; newUsers: number; sessions: number; views: number; avgSessionSec: number; engagementRate: number };

const TOTAL_METRICS = ["activeUsers", "newUsers", "sessions", "screenPageViews", "averageSessionDuration", "engagementRate"];

function toTotals(v?: number[]): GaTotals {
  const [users = 0, newUsers = 0, sessions = 0, views = 0, avgSessionSec = 0, engagementRate = 0] = v ?? [];
  return { users, newUsers, sessions, views, avgSessionSec, engagementRate };
}

async function gaReport(sa: ServiceAccount, propertyId: string, p: Period) {
  const prev = previousPeriod(p);
  const range = [{ startDate: p.start, endDate: p.end }];
  const metrics = (names: string[]) => names.map((name) => ({ name }));
  const byMetric = (name: string) => [{ metric: { metricName: name }, desc: true }];

  const [cur, before, daily, pages, sources, devices, cities, clicks, online] = await Promise.all([
    gaRunReport(sa, propertyId, { dateRanges: range, metrics: metrics(TOTAL_METRICS) }),
    gaRunReport(sa, propertyId, { dateRanges: [{ startDate: prev.start, endDate: prev.end }], metrics: metrics(TOTAL_METRICS) }),
    gaRunReport(sa, propertyId, { dateRanges: range, dimensions: [{ name: "date" }], metrics: metrics(["activeUsers", "screenPageViews"]) }),
    gaRunReport(sa, propertyId, {
      dateRanges: range,
      dimensions: [{ name: "pagePath" }],
      metrics: metrics(["screenPageViews", "activeUsers"]),
      orderBys: byMetric("screenPageViews"),
      limit: 10,
    }),
    gaRunReport(sa, propertyId, {
      dateRanges: range,
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: metrics(["sessions"]),
      orderBys: byMetric("sessions"),
      limit: 8,
    }),
    gaRunReport(sa, propertyId, {
      dateRanges: range,
      dimensions: [{ name: "deviceCategory" }],
      metrics: metrics(["activeUsers"]),
      orderBys: byMetric("activeUsers"),
    }),
    gaRunReport(sa, propertyId, {
      dateRanges: range,
      dimensions: [{ name: "city" }],
      metrics: metrics(["activeUsers"]),
      orderBys: byMetric("activeUsers"),
      limit: 8,
    }),
    gaRunReport(sa, propertyId, {
      dateRanges: range,
      dimensions: [{ name: "eventName" }],
      metrics: metrics(["eventCount"]),
      dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: Object.keys(CLICK_EVENTS) } } },
    }),
    // Chỉ có ý nghĩa khi kỳ xem gồm hôm nay.
    gaRealtimeUsers(sa, propertyId).catch(() => null),
  ]);

  const dailyMap = new Map(daily.map((r) => [`${r.dims[0]!.slice(0, 4)}-${r.dims[0]!.slice(4, 6)}-${r.dims[0]!.slice(6, 8)}`, r.values]));
  const dates: string[] = [];
  for (let d = p.start; d <= p.end; d = addDays(d, 1)) dates.push(d);

  return {
    totals: toTotals(cur[0]?.values),
    prev: toTotals(before[0]?.values),
    daily: dates.map((date) => ({ date, users: dailyMap.get(date)?.[0] ?? 0, views: dailyMap.get(date)?.[1] ?? 0 })),
    pages: pages.map((r) => ({ path: r.dims[0] ?? "", views: r.values[0] ?? 0, users: r.values[1] ?? 0 })),
    sources: sources.map((r) => ({ label: CHANNEL_GROUP_LABELS[r.dims[0] ?? ""] ?? r.dims[0] ?? "", sessions: r.values[0] ?? 0 })),
    devices: devices.map((r) => ({ label: DEVICE_LABELS[r.dims[0] ?? ""] ?? r.dims[0] ?? "", users: r.values[0] ?? 0 })),
    cities: cities.map((r) => ({ label: r.dims[0] === "(not set)" ? "Không rõ" : (r.dims[0] ?? ""), users: r.values[0] ?? 0 })),
    clicks: Object.fromEntries(
      (Object.keys(CLICK_EVENTS) as (keyof typeof CLICK_EVENTS)[]).map((k) => [k, clicks.find((r) => r.dims[0] === k)?.values[0] ?? 0]),
    ) as Record<keyof typeof CLICK_EVENTS, number>,
    online,
  };
}
export type GaReport = Awaited<ReturnType<typeof gaReport>>;

// ---------- Search Console ----------

export type ScTotals = { clicks: number; impressions: number; ctr: number; position: number };

function scTotals(rows: { clicks: number; impressions: number; ctr: number; position: number }[]): ScTotals {
  const r = rows[0];
  return { clicks: r?.clicks ?? 0, impressions: r?.impressions ?? 0, ctr: r?.ctr ?? 0, position: r?.position ?? 0 };
}

async function scReport(sa: ServiceAccount, site: string, p: Period) {
  const prev = previousPeriod(p);
  const range = { startDate: p.start, endDate: p.end };
  const [cur, before, queries, pages] = await Promise.all([
    scQuery(sa, site, range),
    scQuery(sa, site, { startDate: prev.start, endDate: prev.end }),
    scQuery(sa, site, { ...range, dimensions: ["query"], rowLimit: 10 }),
    scQuery(sa, site, { ...range, dimensions: ["page"], rowLimit: 10 }),
  ]);
  const row = (r: (typeof queries)[number]) => ({ key: r.keys[0] ?? "", clicks: r.clicks, impressions: r.impressions, position: r.position });
  return { totals: scTotals(cur), prev: scTotals(before), queries: queries.map(row), pages: pages.map(row) };
}
export type ScReport = Awaited<ReturnType<typeof scReport>>;

// ---------- Chat & đăng ký tư vấn (CSDL của hệ thống) ----------

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

/** Hội thoại, tin nhắn, chuyển nhân viên, khách tiềm năng trong kỳ (không tính chat thử). */
export async function getChatSummary(p: Pick<Period, "start" | "end">) {
  const s = sql`(${p.start}::date::timestamp at time zone ${TZ})`;
  const e = sql`((${p.end}::date + 1)::timestamp at time zone ${TZ})`;
  const [byChannel, msg, leads] = await Promise.all([
    rows<{ type: ChannelType; n: number }>(sql`
      select ch.type, count(*)::int as n
      from conversations c join channels ch on ch.id = c.channel_id
      where not c.is_test and c.created_at >= ${s} and c.created_at < ${e}
      group by ch.type
    `),
    rows<{ customer_messages: number; active: number; handoffs: number; staff_replies: number }>(sql`
      select
        count(*) filter (where m.role = 'user')::int as customer_messages,
        count(distinct m.conversation_id) filter (where m.role = 'user')::int as active,
        count(*) filter (where m.role = 'system' and m.content like 'Chuyển cho nhân viên:%')::int as handoffs,
        count(*) filter (where m.role = 'staff')::int as staff_replies
      from messages m join conversations c on c.id = m.conversation_id
      where not c.is_test and c.channel_id is not null and m.created_at >= ${s} and m.created_at < ${e}
    `),
    rows<{ total: number; web_form: number }>(sql`
      select count(*)::int as total,
        count(*) filter (where data->>'Nguồn' = 'Form trên website')::int as web_form
      from leads where created_at >= ${s} and created_at < ${e}
    `),
  ]);
  const m = msg[0];
  return {
    newConversations: byChannel.reduce((a, r) => a + r.n, 0),
    byChannel: Object.fromEntries(byChannel.map((r) => [r.type, r.n])) as Partial<Record<ChannelType, number>>,
    customerMessages: m?.customer_messages ?? 0,
    activeConversations: m?.active ?? 0,
    handoffs: m?.handoffs ?? 0,
    staffReplies: m?.staff_replies ?? 0,
    leads: leads[0]?.total ?? 0,
    webFormLeads: leads[0]?.web_form ?? 0,
  };
}
export type ChatSummary = Awaited<ReturnType<typeof getChatSummary>>;

// ---------- Gộp ----------

export type WebsiteReport = {
  period: Period;
  ga: Section<GaReport>;
  sc: Section<ScReport>;
  chat: Section<ChatSummary>;
  serviceAccountEmail: string;
};

export async function getWebsiteReport(p: Period): Promise<WebsiteReport> {
  const cfg = await getGoogleConfig();
  const sa = cfg.serviceAccount;
  const noKey = "Chưa nhập khoá tài khoản dịch vụ Google";

  const ga: Promise<Section<GaReport>> = !cfg.propertyId
    ? Promise.resolve({ status: "off", reason: "Chưa nhập Property ID của Google Analytics 4" })
    : !sa
      ? Promise.resolve({ status: "off", reason: noKey })
      : section(() => remember(`ga:${cfg.propertyId}:${p.start}:${p.end}`, () => gaReport(sa, cfg.propertyId, p)));
  const sc: Promise<Section<ScReport>> = !cfg.searchConsoleSite
    ? Promise.resolve({ status: "off", reason: "Chưa nhập trang web trong Search Console" })
    : !sa
      ? Promise.resolve({ status: "off", reason: noKey })
      : section(() => remember(`sc:${cfg.searchConsoleSite}:${p.start}:${p.end}`, () => scReport(sa, cfg.searchConsoleSite, p)));

  const [gaRes, scRes, chat] = await Promise.all([ga, sc, section(() => getChatSummary(p))]);
  return { period: p, ga: gaRes, sc: scRes, chat, serviceAccountEmail: cfg.serviceAccountEmail };
}

/** Kiểm tra nhanh kết nối (nút "Kiểm tra kết nối" trong cài đặt). Không dùng bộ nhớ đệm. */
export async function testGoogleConnection() {
  const cfg = await getGoogleConfig();
  const sa = cfg.serviceAccount;
  const out: { ga: string; sc: string; ok: boolean } = { ga: "", sc: "", ok: true };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
  if (!sa) return { ga: "Chưa nhập khoá tài khoản dịch vụ", sc: "Chưa nhập khoá tài khoản dịch vụ", ok: false };
  if (!cfg.propertyId) out.ga = "Chưa nhập Property ID";
  else {
    try {
      const r = await gaRunReport(sa, cfg.propertyId, {
        dateRanges: [{ startDate: addDays(today, -6), endDate: today }],
        metrics: [{ name: "activeUsers" }],
      });
      out.ga = `Kết nối được: ${r[0]?.values[0] ?? 0} người truy cập trong 7 ngày qua`;
    } catch (e) {
      out.ga = e instanceof Error ? e.message : "Lỗi";
      out.ok = false;
    }
  }
  if (!cfg.searchConsoleSite) out.sc = "Chưa nhập trang web Search Console";
  else {
    try {
      const r = await scQuery(sa, cfg.searchConsoleSite, { startDate: addDays(today, -27), endDate: today });
      out.sc = `Kết nối được: ${r[0]?.clicks ?? 0} lượt nhấp từ Google trong 28 ngày qua`;
    } catch (e) {
      out.sc = e instanceof Error ? e.message : "Lỗi";
      out.ok = false;
    }
  }
  memo.clear();
  return out;
}
