import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { previousPeriod, TZ, type Period } from "@/lib/periods";
import { classifySource, isBot, parseUserAgent, SOURCE_INTERNAL } from "@/lib/site-analytics-shared";

/**
 * Bộ đếm người truy cập riêng của website (lưu trong CSDL, không qua Google).
 * - Trình duyệt gửi một lượt xem mỗi lần mở trang (POST /api/track), rồi báo "còn mở" mỗi 30 giây
 *   (POST /api/track/ping) để tính thời gian xem và người đang online.
 * - Không lưu IP. Mã khách là chuỗi ngẫu nhiên do trình duyệt tạo; xoá localStorage là thành khách mới.
 * - Nhân viên đang đăng nhập (cookie vd_session) và bot không được tính.
 */

const ID_RE = /^[A-Za-z0-9_-]{8,40}$/;
/** Trang còn mở trong khoảng này thì tính là đang online. */
export const ONLINE_WINDOW_MIN = 2;
/** Một lượt xem tính tối đa 30 phút (tab để quên không làm lệch thời gian trung bình). */
const MAX_VIEW_SEC = 30 * 60;
export const KEEP_DAYS = 400;

export type TrackInput = {
  visitorId: string;
  sessionId: string;
  isNew: boolean;
  /** Đường dẫn trang kèm query (chỉ đọc utm / gclid / fbclid). */
  url: string;
  referrer: string;
};

function ownHosts(requestHost: string | null) {
  const hosts = [requestHost ?? ""];
  for (const u of [process.env.APP_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]) {
    try {
      if (u) hosts.push(new URL(u).host);
    } catch {}
  }
  return hosts.filter(Boolean);
}

function header(h: Headers, name: string) {
  const v = h.get(name);
  if (!v) return null;
  try {
    return decodeURIComponent(v).slice(0, 80);
  } catch {
    return v.slice(0, 80);
  }
}

/** Ghi một lượt xem. Trả về id để trình duyệt báo "còn mở", hoặc null nếu không tính. */
export async function recordPageView(input: TrackInput, headers: Headers): Promise<string | null> {
  const ua = headers.get("user-agent") ?? "";
  if (isBot(ua)) return null;
  if (!ID_RE.test(input.visitorId) || !ID_RE.test(input.sessionId)) return null;

  let url: URL;
  try {
    url = new URL(input.url, "http://x");
  } catch {
    return null;
  }
  const path = url.pathname.slice(0, 300);
  // Chỉ đếm trang của website công khai.
  if (!path.startsWith("/") || /^\/(api|_next|w\/|widget|login|dashboard|inbox|leads|train|settings|website|members)(\/|$)/.test(path)) return null;

  let referrerHost: string | null = null;
  try {
    referrerHost = input.referrer ? new URL(input.referrer).host.toLowerCase().slice(0, 120) : null;
  } catch {}
  const source = classifySource({ referrerHost, ownHosts: ownHosts(headers.get("host")), params: url.searchParams });
  const { device, browser, os } = parseUserAgent(ua);

  const [row] = await db
    .insert(schema.pageViews)
    .values({
      visitorId: input.visitorId,
      sessionId: input.sessionId,
      isNew: input.isNew,
      path,
      referrerHost: source === SOURCE_INTERNAL ? null : referrerHost,
      source,
      utmCampaign: url.searchParams.get("utm_campaign")?.slice(0, 80) || null,
      device,
      browser,
      os,
      // Vercel tự gắn quốc gia / thành phố theo IP (IP không được lưu).
      country: header(headers, "x-vercel-ip-country"),
      city: header(headers, "x-vercel-ip-city"),
    })
    .returning({ id: schema.pageViews.id });
  return row?.id ?? null;
}

/** Trang vẫn đang mở: cập nhật thời điểm cuối. Chỉ nhận lượt xem của chính khách đó, trong 2 giờ. */
export async function pingPageView(viewId: string, visitorId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(viewId) || !ID_RE.test(visitorId)) return;
  await db
    .update(schema.pageViews)
    .set({ lastSeenAt: new Date() })
    .where(
      and(
        eq(schema.pageViews.id, viewId),
        eq(schema.pageViews.visitorId, visitorId),
        gt(schema.pageViews.createdAt, new Date(Date.now() - 2 * 3600_000)),
      ),
    );
}

/** Xoá dữ liệu cũ (cron maintenance). */
export async function pruneOldPageViews() {
  const r = await db.execute(sql`delete from page_views where created_at < now() - make_interval(days => ${KEEP_DAYS})`);
  return (r as unknown as { count?: number }).count ?? 0;
}

// ---------- Báo cáo ----------

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

function bounds(p: Pick<Period, "start" | "end">) {
  return {
    s: sql`(${p.start}::date::timestamp at time zone ${TZ})`,
    e: sql`((${p.end}::date + 1)::timestamp at time zone ${TZ})`,
  };
}

const viewSec = sql`least(extract(epoch from coalesce(last_seen_at, created_at) - created_at), ${MAX_VIEW_SEC})`;

async function totals(p: Pick<Period, "start" | "end">) {
  const { s, e } = bounds(p);
  const [t] = await rows<{ views: number; visitors: number; new_visitors: number; sessions: number }>(sql`
    select count(*)::int as views,
      count(distinct visitor_id)::int as visitors,
      count(distinct visitor_id) filter (where is_new)::int as new_visitors,
      count(distinct session_id)::int as sessions
    from page_views where created_at >= ${s} and created_at < ${e}
  `);
  const [ss] = await rows<{ avg_sec: number | null; pages: number | null; bounce: number | null }>(sql`
    select avg(d)::float as avg_sec, avg(n)::float as pages, (count(*) filter (where n = 1))::float / nullif(count(*), 0) as bounce
    from (
      select session_id, count(*) as n, sum(${viewSec}) as d
      from page_views where created_at >= ${s} and created_at < ${e}
      group by session_id
    ) x
  `);
  return {
    views: t?.views ?? 0,
    visitors: t?.visitors ?? 0,
    newVisitors: t?.new_visitors ?? 0,
    sessions: t?.sessions ?? 0,
    avgSessionSec: ss?.avg_sec ?? 0,
    pagesPerSession: ss?.pages ?? 0,
    bounceRate: ss?.bounce ?? 0,
  };
}

export type RecentSession = {
  sessionId: string;
  visitorId: string;
  start: string;
  lastSeen: string;
  online: boolean;
  paths: string[];
  source: string;
  campaign: string | null;
  device: string;
  browser: string;
  os: string;
  city: string | null;
  country: string | null;
  isNew: boolean;
  /** Số lần (phiên) khách này đã vào website từ trước tới nay. */
  visits: number;
  durationSec: number;
};

/** Phiên gần nhất, mới nhất trước. */
export async function recentSessions(limit = 30, visitorId?: string): Promise<RecentSession[]> {
  const byVisitor = visitorId ? sql`where visitor_id = ${visitorId}` : sql`where created_at > now() - interval '30 days'`;
  const list = await rows<{
    session_id: string;
    visitor_id: string;
    start: Date;
    last_seen: Date;
    paths: string[];
    source: string;
    campaign: string | null;
    device: string;
    browser: string;
    os: string;
    city: string | null;
    country: string | null;
    is_new: boolean;
    duration: number;
  }>(sql`
    select session_id,
      min(visitor_id) as visitor_id,
      min(created_at) as start,
      max(coalesce(last_seen_at, created_at)) as last_seen,
      array_agg(path order by created_at) as paths,
      (array_agg(source order by created_at) filter (where source <> ${SOURCE_INTERNAL}))[1] as source,
      (array_agg(utm_campaign order by created_at) filter (where utm_campaign is not null))[1] as campaign,
      min(device) as device, min(browser) as browser, min(os) as os,
      (array_agg(city order by created_at))[1] as city,
      (array_agg(country order by created_at))[1] as country,
      bool_or(is_new) as is_new,
      sum(${viewSec})::int as duration
    from page_views ${byVisitor}
    group by session_id
    order by max(created_at) desc
    limit ${limit}
  `);
  const visitors = [...new Set(list.map((r) => r.visitor_id))];
  const visits = visitors.length
    ? await rows<{ visitor_id: string; n: number }>(sql`
        select visitor_id, count(distinct session_id)::int as n from page_views
        where visitor_id in (${sql.join(visitors.map((v) => sql`${v}`), sql`, `)})
        group by visitor_id
      `)
    : [];
  const visitMap = new Map(visits.map((v) => [v.visitor_id, v.n]));
  const onlineSince = Date.now() - ONLINE_WINDOW_MIN * 60_000;
  return list.map((r) => ({
    sessionId: r.session_id,
    visitorId: r.visitor_id,
    start: new Date(r.start).toISOString(),
    lastSeen: new Date(r.last_seen).toISOString(),
    online: new Date(r.last_seen).getTime() > onlineSince,
    paths: r.paths,
    source: r.source ?? SOURCE_INTERNAL,
    campaign: r.campaign,
    device: r.device,
    browser: r.browser,
    os: r.os,
    city: r.city,
    country: r.country,
    isNew: r.is_new,
    visits: visitMap.get(r.visitor_id) ?? 1,
    durationSec: r.duration ?? 0,
  }));
}

export async function getVisitorReport(p: Period) {
  const { s, e } = bounds(p);
  const inPeriod = sql`created_at >= ${s} and created_at < ${e}`;
  const [now, prev, daily, pages, sources, devices, browsers, cities, online, recent] = await Promise.all([
    totals(p),
    totals(previousPeriod(p)),
    rows<{ date: string; visitors: number; views: number }>(sql`
      select to_char(d, 'YYYY-MM-DD') as date, coalesce(x.visitors, 0)::int as visitors, coalesce(x.views, 0)::int as views
      from generate_series(${p.start}::date, ${p.end}::date, interval '1 day') d
      left join (
        select (created_at at time zone ${TZ})::date as day, count(distinct visitor_id) as visitors, count(*) as views
        from page_views where ${inPeriod} group by 1
      ) x on x.day = d::date
      order by d
    `),
    rows<{ path: string; views: number; visitors: number; avg_sec: number }>(sql`
      select path, count(*)::int as views, count(distinct visitor_id)::int as visitors, avg(${viewSec})::float as avg_sec
      from page_views where ${inPeriod} group by path order by views desc limit 12
    `),
    // Nguồn tính theo phiên: lượt xem đầu tiên không phải chuyển trang nội bộ.
    rows<{ label: string; sessions: number }>(sql`
      select coalesce(src, ${SOURCE_INTERNAL}) as label, count(*)::int as sessions from (
        select (array_agg(source order by created_at) filter (where source <> ${SOURCE_INTERNAL}))[1] as src
        from page_views where ${inPeriod} group by session_id
      ) x group by 1 order by sessions desc limit 10
    `),
    rows<{ label: string; visitors: number }>(sql`
      select device as label, count(distinct visitor_id)::int as visitors from page_views where ${inPeriod} group by 1 order by 2 desc
    `),
    rows<{ label: string; visitors: number }>(sql`
      select browser as label, count(distinct visitor_id)::int as visitors from page_views where ${inPeriod} group by 1 order by 2 desc limit 8
    `),
    rows<{ city: string | null; country: string | null; visitors: number }>(sql`
      select city, country, count(distinct visitor_id)::int as visitors
      from page_views where ${inPeriod} group by 1, 2 order by 3 desc limit 8
    `),
    rows<{ n: number }>(sql`
      select count(distinct visitor_id)::int as n from page_views
      where coalesce(last_seen_at, created_at) > now() - make_interval(mins => ${ONLINE_WINDOW_MIN})
    `),
    recentSessions(30),
  ]);
  return { totals: now, prev, daily, pages, sources, devices, browsers, cities, online: online[0]?.n ?? 0, recent };
}
export type VisitorReport = Awaited<ReturnType<typeof getVisitorReport>>;
