import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

const TZ = "Asia/Ho_Chi_Minh";

export const RANGES = [7, 30, 90] as const;
export type RangeDays = (typeof RANGES)[number];

type ChannelType = "zalo" | "zalo_bot" | "facebook" | "telegram" | "web";
type Intent = "driver_rent" | "owner_join" | "company_rent" | "other" | "unknown";

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

const n = (v: unknown) => Number(v ?? 0);

/**
 * Số liệu cho trang Tổng quan, tính theo ngày giờ Việt Nam.
 * Kỳ hiện tại = `days` ngày gần nhất (gồm hôm nay); kỳ trước = `days` ngày liền trước để so sánh.
 */
export async function getDashboardStats(botId: string, days: RangeDays) {
  const start = sql`((date_trunc('day', now() at time zone ${TZ}) - make_interval(days => ${days - 1})) at time zone ${TZ})`;
  const prevStart = sql`(${start} - make_interval(days => ${days}))`;
  const day = (col: ReturnType<typeof sql>) => sql`to_char(${col} at time zone ${TZ}, 'YYYY-MM-DD')`;

  const [kpi, daily, byChannel, byIntent, leadStatus, dailyCost, costByKind, unanswered] = await Promise.all([
    // Chỉ số chính: kỳ này và kỳ trước.
    rows<Record<string, unknown>>(sql`
      with conv as (
        select created_at from conversations
        where bot_id = ${botId} and not is_test and channel_id is not null and created_at >= ${prevStart}
      ),
      msg as (
        select m.role, m.content, m.latency_ms, m.model, m.created_at
        from messages m join conversations c on c.id = m.conversation_id
        where c.bot_id = ${botId} and not c.is_test and c.channel_id is not null and m.created_at >= ${prevStart}
      ),
      ld as (select created_at from leads where bot_id = ${botId} and created_at >= ${prevStart}),
      usage as (select cost_usd, is_test, created_at from ai_usage where bot_id = ${botId} and created_at >= ${prevStart})
      select
        (select count(*) from conv where created_at >= ${start}) as conversations,
        (select count(*) from conv where created_at < ${start}) as conversations_prev,
        (select count(*) from msg where role = 'user' and created_at >= ${start}) as customer_messages,
        (select count(*) from msg where role = 'user' and created_at < ${start}) as customer_messages_prev,
        (select count(*) from msg where role = 'bot' and created_at >= ${start}) as bot_replies,
        (select count(*) from msg where role = 'staff' and created_at >= ${start}) as staff_replies,
        (select count(*) from msg where role = 'system' and content like 'Chuyển cho nhân viên:%' and created_at >= ${start}) as handoffs,
        (select count(*) from msg where role = 'system' and content like 'Chuyển cho nhân viên:%' and created_at < ${start}) as handoffs_prev,
        (select avg(latency_ms) from msg where role = 'bot' and model is not null and created_at >= ${start}) as avg_latency_ms,
        (select count(*) from ld where created_at >= ${start}) as leads,
        (select count(*) from ld where created_at < ${start}) as leads_prev,
        (select coalesce(sum(cost_usd), 0) from usage where not is_test and created_at >= ${start}) as cost,
        (select coalesce(sum(cost_usd), 0) from usage where not is_test and created_at < ${start}) as cost_prev,
        (select coalesce(sum(cost_usd), 0) from usage where is_test and created_at >= ${start}) as cost_test
    `),
    // Hội thoại mới mỗi ngày theo kênh.
    rows<{ d: string; type: ChannelType; n: number }>(sql`
      select ${day(sql`c.created_at`)} as d, ch.type, count(*)::int as n
      from conversations c join channels ch on ch.id = c.channel_id
      where c.bot_id = ${botId} and not c.is_test and c.created_at >= ${start}
      group by 1, 2
    `),
    // Theo kênh.
    rows<{ type: ChannelType; conversations: number; messages: number; leads: number; handoffs: number }>(sql`
      select ch.type,
        count(distinct c.id) filter (where c.created_at >= ${start})::int as conversations,
        count(distinct m.id) filter (where m.role = 'user')::int as messages,
        count(distinct l.id)::int as leads,
        count(distinct m.id) filter (where m.role = 'system' and m.content like 'Chuyển cho nhân viên:%')::int as handoffs
      from channels ch
      left join conversations c on c.channel_id = ch.id and not c.is_test
      left join messages m on m.conversation_id = c.id and m.created_at >= ${start}
      left join leads l on l.conversation_id = c.id and l.created_at >= ${start}
      where ch.bot_id = ${botId}
      group by ch.type
    `),
    // Theo nhóm khách.
    rows<{ intent: Intent; conversations: number; leads: number; won: number }>(sql`
      select c.intent,
        count(distinct c.id)::int as conversations,
        count(distinct l.id)::int as leads,
        count(distinct l.id) filter (where l.status = 'won')::int as won
      from conversations c
      left join leads l on l.conversation_id = c.id
      where c.bot_id = ${botId} and not c.is_test and c.channel_id is not null and c.created_at >= ${start}
      group by c.intent
    `),
    rows<{ status: "new" | "contacted" | "won" | "lost"; n: number }>(sql`
      select status, count(*)::int as n from leads
      where bot_id = ${botId} and created_at >= ${start} group by status
    `),
    rows<{ d: string; cost: string }>(sql`
      select ${day(sql`created_at`)} as d, sum(cost_usd)::text as cost
      from ai_usage where bot_id = ${botId} and not is_test and created_at >= ${start}
      group by 1
    `),
    rows<{ kind: "reply" | "analyze" | "vision"; is_test: boolean; calls: number; cost: string; tokens: number }>(sql`
      select kind, is_test, count(*)::int as calls, coalesce(sum(cost_usd), 0)::text as cost,
        (sum(tokens_in) + sum(tokens_out))::int as tokens
      from ai_usage where bot_id = ${botId} and created_at >= ${start}
      group by kind, is_test
    `),
    // Câu hỏi bot trả lời mà không tìm thấy tài liệu / cặp mẫu nào: gợi ý dạy thêm.
    rows<{ message_id: string; conversation_id: string; question: string; answer: string; created_at: string }>(sql`
      select m.id as message_id, m.conversation_id, q.content as question, m.content as answer, m.created_at::text
      from messages m
      join conversations c on c.id = m.conversation_id
      cross join lateral (
        select content from messages u
        where u.conversation_id = m.conversation_id and u.role = 'user' and u.created_at < m.created_at
        order by u.created_at desc limit 1
      ) q
      where c.bot_id = ${botId} and not c.is_test and m.role = 'bot' and m.model is not null
        and (m.missing_info or jsonb_array_length(m.sources) = 0) and m.created_at >= ${start}
        and not exists (select 1 from qa_pairs p where p.source_message_id = m.id)
      order by m.created_at desc
      limit 8
    `),
  ]);

  const k = kpi[0] ?? {};
  const conversations = n(k.conversations);

  // Đủ các ngày trong kỳ (ngày không có dữ liệu = 0).
  const dates: string[] = [];
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
  for (let i = days - 1; i >= 0; i--) dates.push(fmt.format(new Date(Date.now() - i * 86_400_000)));

  const costMap = new Map(dailyCost.map((r) => [r.d, Number(r.cost)]));

  return {
    days,
    kpi: {
      conversations,
      conversationsPrev: n(k.conversations_prev),
      customerMessages: n(k.customer_messages),
      customerMessagesPrev: n(k.customer_messages_prev),
      botReplies: n(k.bot_replies),
      staffReplies: n(k.staff_replies),
      handoffs: n(k.handoffs),
      handoffsPrev: n(k.handoffs_prev),
      avgLatencyMs: k.avg_latency_ms == null ? null : n(k.avg_latency_ms),
      leads: n(k.leads),
      leadsPrev: n(k.leads_prev),
      cost: n(k.cost),
      costPrev: n(k.cost_prev),
      costTest: n(k.cost_test),
    },
    daily: dates.map((d) => {
      const row = { date: d, zalo: 0, zalo_bot: 0, facebook: 0, telegram: 0, web: 0 };
      for (const r of daily) if (r.d === d) row[r.type] = r.n;
      return row;
    }),
    dailyCost: dates.map((d) => ({ date: d, cost: costMap.get(d) ?? 0 })),
    byChannel,
    byIntent,
    leadStatus: Object.fromEntries(leadStatus.map((r) => [r.status, r.n])) as Partial<
      Record<"new" | "contacted" | "won" | "lost", number>
    >,
    costByKind: costByKind.map((r) => ({ ...r, cost: Number(r.cost) })),
    unanswered,
  };
}
export type DashboardStats = Awaited<ReturnType<typeof getDashboardStats>>;
