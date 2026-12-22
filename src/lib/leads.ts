import "server-only";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { WEB_FORM_SOURCE } from "@/lib/lead-sources";

export const LeadFilter = z.object({
  source: z.enum(["web", "chat", "all"]).catch("all"),
  type: z.enum(["driver_rent", "owner_join", "company_rent", "other", "all"]).catch("all"),
  status: z.enum(["new", "contacted", "won", "lost", "all"]).catch("all"),
  q: z.string().trim().max(100).catch(""),
});
export type LeadFilter = z.infer<typeof LeadFilter>;

export async function listLeads(f: LeadFilter, limit = 500) {
  const l = schema.leads;
  const where: SQL[] = [];
  if (f.type !== "all") where.push(eq(l.type, f.type));
  if (f.status !== "all") where.push(eq(l.status, f.status));
  if (f.source === "web") where.push(sql`${l.data}->>'Nguồn' = ${WEB_FORM_SOURCE}`);
  if (f.source === "chat") where.push(sql`coalesce(${l.data}->>'Nguồn', '') <> ${WEB_FORM_SOURCE}`);
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(l.name, like), ilike(l.phone, like), ilike(l.note, like), ilike(schema.contacts.name, like))!);
  }
  const rows = await db
    .select({
      id: l.id,
      type: l.type,
      status: l.status,
      name: l.name,
      phone: l.phone,
      data: l.data,
      note: l.note,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
      conversationId: l.conversationId,
      contactName: schema.contacts.name,
      contactPhone: schema.contacts.phone,
      channelType: schema.channels.type,
    })
    .from(l)
    .leftJoin(schema.contacts, eq(l.contactId, schema.contacts.id))
    .leftJoin(schema.channels, eq(schema.contacts.channelId, schema.channels.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(l.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    name: r.name ?? r.contactName,
    phone: r.phone ?? r.contactPhone,
    data: (r.data ?? {}) as Record<string, string>,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}
export type LeadRow = Awaited<ReturnType<typeof listLeads>>[number];
