import "server-only";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { resolveLang, type Lang } from "@/lib/lang";

export const InboxFilter = z.object({
  /** needs = chờ tiếp nhận + nhân viên đang xử lý. */
  status: z.enum(["needs", "waiting", "human", "bot", "closed", "all"]).catch("all"),
  channel: z.enum(["zalo", "zalo_bot", "facebook", "telegram", "web", "all"]).catch("all"),
  intent: z.enum(["driver_rent", "owner_join", "company_rent", "other", "unknown", "all"]).catch("all"),
  q: z.string().trim().max(100).catch(""),
});
export type InboxFilter = z.infer<typeof InboxFilter>;

export type InboxItem = {
  id: string;
  status: "bot" | "waiting" | "human" | "closed";
  intent: string;
  unreadCount: number;
  lastMessageAt: string;
  channelType: "zalo" | "zalo_bot" | "facebook" | "telegram" | "web" | null;
  contactName: string | null;
  contactPhone: string | null;
  contactExternalId: string | null;
  avatarUrl: string | null;
  assignedName: string | null;
  preview: string | null;
  previewRole: string | null;
  /** Ngôn ngữ khách đang dùng (theo các tin gần nhất của khách). */
  lang: Lang;
};

export async function listConversations(f: InboxFilter): Promise<InboxItem[]> {
  const c = schema.conversations;
  const where: SQL[] = [eq(c.isTest, false), isNotNull(c.channelId)];
  if (f.status === "needs") where.push(inArray(c.status, ["waiting", "human"]));
  else if (f.status !== "all") where.push(eq(c.status, f.status));
  if (f.channel !== "all") where.push(eq(schema.channels.type, f.channel));
  if (f.intent !== "all") where.push(eq(c.intent, f.intent));
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    where.push(
      or(
        ilike(schema.contacts.name, like),
        ilike(schema.contacts.phone, like),
        sql`exists (select 1 from messages m where m.conversation_id = ${c.id} and m.content ilike ${like})`,
      )!,
    );
  }

  const last = db
    .select({
      conversationId: schema.messages.conversationId,
      content: schema.messages.content,
      role: schema.messages.role,
      rn: sql<number>`row_number() over (partition by ${schema.messages.conversationId} order by ${schema.messages.createdAt} desc)`.as("rn"),
    })
    .from(schema.messages)
    .where(inArray(schema.messages.role, ["user", "bot", "staff"]))
    .as("last");

  const rows = await db
    .select({
      id: c.id,
      status: c.status,
      intent: c.intent,
      unreadCount: c.unreadCount,
      lastMessageAt: c.lastMessageAt,
      channelType: schema.channels.type,
      contactName: schema.contacts.name,
      contactPhone: schema.contacts.phone,
      contactExternalId: schema.contacts.externalId,
      avatarUrl: schema.contacts.avatarUrl,
      assignedName: schema.users.name,
      preview: last.content,
      previewRole: last.role,
    })
    .from(c)
    .leftJoin(schema.channels, eq(c.channelId, schema.channels.id))
    .leftJoin(schema.contacts, eq(c.contactId, schema.contacts.id))
    .leftJoin(schema.users, eq(c.assignedTo, schema.users.id))
    .leftJoin(last, and(eq(last.conversationId, c.id), eq(last.rn, 1)))
    .where(and(...where))
    // Hội thoại cần nhân viên xử lý luôn lên đầu.
    // Khách chờ tiếp nhận lên đầu, rồi tới hội thoại nhân viên đang xử lý.
    .orderBy(sql`case ${c.status} when 'waiting' then 0 when 'human' then 1 else 2 end`, desc(c.lastMessageAt))
    .limit(200);

  const langs = await customerLangs(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, lastMessageAt: r.lastMessageAt.toISOString(), lang: langs.get(r.id) ?? "vi" }));
}

/** Ngôn ngữ khách trong từng hội thoại, xét tối đa 6 tin gần nhất của khách. */
async function customerLangs(conversationIds: string[]) {
  const result = new Map<string, Lang>();
  if (!conversationIds.length) return result;
  const recent = db
    .select({
      conversationId: schema.messages.conversationId,
      content: schema.messages.content,
      rn: sql<number>`row_number() over (partition by ${schema.messages.conversationId} order by ${schema.messages.createdAt} desc)`.as("rn"),
    })
    .from(schema.messages)
    .where(and(inArray(schema.messages.conversationId, conversationIds), eq(schema.messages.role, "user")))
    .as("recent");
  const rows = await db
    .select({ conversationId: recent.conversationId, content: recent.content })
    .from(recent)
    .where(sql`${recent.rn} <= 6`)
    .orderBy(recent.conversationId, recent.rn);
  const texts = new Map<string, string[]>();
  for (const r of rows) texts.set(r.conversationId, [...(texts.get(r.conversationId) ?? []), r.content]);
  for (const [id, list] of texts) result.set(id, resolveLang(list));
  return result;
}

export async function getConversationDetail(id: string, afterIso?: string) {
  const conv = await db.query.conversations.findFirst({ where: eq(schema.conversations.id, id) });
  if (!conv || conv.isTest) return null;
  const [contact, channel, assigned, lead] = await Promise.all([
    conv.contactId ? db.query.contacts.findFirst({ where: eq(schema.contacts.id, conv.contactId) }) : null,
    conv.channelId
      ? db.query.channels.findFirst({
          where: eq(schema.channels.id, conv.channelId),
          columns: { id: true, type: true, name: true },
        })
      : null,
    conv.assignedTo
      ? db.query.users.findFirst({ where: eq(schema.users.id, conv.assignedTo), columns: { id: true, name: true } })
      : null,
    db.query.leads.findFirst({ where: eq(schema.leads.conversationId, conv.id) }),
  ]);

  // Thành viên giới thiệu: theo phiếu khách, hoặc mã lưu khi khách đến từ link ?ref= (chưa có phiếu).
  const refCode = (contact?.metadata as { ref?: unknown } | null)?.ref;
  const referrer = await db.query.members.findFirst({
    where: lead?.referrerId
      ? eq(schema.members.id, lead.referrerId)
      : typeof refCode === "string"
        ? eq(schema.members.refCode, refCode)
        : sql`false`,
    columns: { name: true, refCode: true },
  });

  const after = afterIso ? new Date(afterIso) : null;
  const messages = await db
    .select({
      id: schema.messages.id,
      role: schema.messages.role,
      content: schema.messages.content,
      createdAt: schema.messages.createdAt,
      authorName: schema.users.name,
      sources: schema.messages.sources,
    })
    .from(schema.messages)
    .leftJoin(schema.users, eq(schema.messages.createdById, schema.users.id))
    .where(
      and(
        eq(schema.messages.conversationId, conv.id),
        after && !Number.isNaN(after.getTime()) ? gt(schema.messages.createdAt, after) : undefined,
      ),
    )
    .orderBy(asc(schema.messages.createdAt))
    .limit(500);

  return {
    id: conv.id,
    status: conv.status,
    intent: conv.intent,
    unreadCount: conv.unreadCount,
    assigned: assigned ?? null,
    channel: channel ?? null,
    contact: contact
      ? { id: contact.id, name: contact.name, phone: contact.phone, avatarUrl: contact.avatarUrl, externalId: contact.externalId }
      : null,
    lead: lead
      ? { id: lead.id, status: lead.status, type: lead.type, name: lead.name, phone: lead.phone, data: lead.data as Record<string, string> }
      : null,
    referrer: referrer ? { name: referrer.name, code: referrer.refCode } : null,
    messages: messages.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
      sourceCount: Array.isArray(m.sources) ? m.sources.length : 0,
      sources: undefined,
    })),
  };
}
export type ConversationDetail = NonNullable<Awaited<ReturnType<typeof getConversationDetail>>>;

/** Số hội thoại đang chờ nhân viên và số có tin chưa đọc (cho huy hiệu trên menu). */
export async function inboxCounts() {
  const c = schema.conversations;
  const [row] = await db
    .select({
      waiting: count(sql`case when ${c.status} = 'waiting' then 1 end`),
      unread: count(sql`case when ${c.unreadCount} > 0 and ${c.status} <> 'closed' then 1 end`),
    })
    .from(c)
    .where(and(eq(c.isTest, false), isNotNull(c.channelId)));
  return { waiting: row?.waiting ?? 0, unread: row?.unread ?? 0 };
}
