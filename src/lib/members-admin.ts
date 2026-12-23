import "server-only";
import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db, schema } from "@/db";
import { MEMBER_TYPES } from "./members-shared";

export const MemberFilter = z.object({
  status: z.enum(["pending", "active", "locked", "rejected", "all"]).catch("all"),
  type: z.enum([...MEMBER_TYPES, "all"]).catch("all"),
  q: z.string().trim().max(100).catch(""),
});
export type MemberFilter = z.infer<typeof MemberFilter>;

export async function listMembers(f: MemberFilter) {
  const m = schema.members;
  const inviter = alias(schema.members, "inviter");
  const where: SQL[] = [];
  if (f.status !== "all") where.push(eq(m.status, f.status));
  if (f.type !== "all") where.push(eq(m.type, f.type));
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(m.name, like), ilike(m.phone, like), ilike(m.refCode, like))!);
  }
  const rows = await db
    .select({
      id: m.id,
      name: m.name,
      phone: m.phone,
      type: m.type,
      status: m.status,
      refCode: m.refCode,
      email: m.email,
      idNumber: m.idNumber,
      bankName: m.bankName,
      bankAccount: m.bankAccount,
      bankHolder: m.bankHolder,
      note: m.note,
      createdAt: m.createdAt,
      lastLoginAt: m.lastLoginAt,
      inviterName: inviter.name,
      inviterCode: inviter.refCode,
      referrals: sql<number>`(select count(*)::int from ${schema.leads} where ${schema.leads.referrerId} = ${m.id})`,
      won: sql<number>`(select count(*)::int from ${schema.leads} where ${schema.leads.referrerId} = ${m.id} and ${schema.leads.status} = 'won')`,
      unpaid: sql<number>`(select coalesce(sum(amount), 0)::bigint from ${schema.commissions} where ${schema.commissions.memberId} = ${m.id} and ${schema.commissions.status} in ('pending', 'approved'))`,
      paid: sql<number>`(select coalesce(sum(amount), 0)::bigint from ${schema.commissions} where ${schema.commissions.memberId} = ${m.id} and ${schema.commissions.status} = 'paid')`,
    })
    .from(m)
    .leftJoin(inviter, eq(m.invitedById, inviter.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(sql`${m.status} = 'pending' desc`, desc(m.createdAt))
    .limit(1000);
  return rows.map((r) => ({
    ...r,
    unpaid: Number(r.unpaid),
    paid: Number(r.paid),
    createdAt: r.createdAt.toISOString(),
    lastLoginAt: r.lastLoginAt?.toISOString() ?? null,
  }));
}
export type MemberRow = Awaited<ReturnType<typeof listMembers>>[number];

export async function memberStatusCounts() {
  const rows = await db.select({ status: schema.members.status, n: count() }).from(schema.members).groupBy(schema.members.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<string, number>>;
}

export const CommissionFilter = z.object({
  status: z.enum(["pending", "approved", "paid", "cancelled", "all"]).catch("all"),
  q: z.string().trim().max(100).catch(""),
});
export type CommissionFilter = z.infer<typeof CommissionFilter>;

export async function listCommissions(f: CommissionFilter, limit = 1000) {
  const c = schema.commissions;
  const m = schema.members;
  const where: SQL[] = [];
  if (f.status !== "all") where.push(eq(c.status, f.status));
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(m.name, like), ilike(m.phone, like), ilike(m.refCode, like), ilike(c.title, like))!);
  }
  const rows = await db
    .select({
      id: c.id,
      leadId: c.leadId,
      title: c.title,
      baseAmount: c.baseAmount,
      rate: c.rate,
      amount: c.amount,
      status: c.status,
      note: c.note,
      payoutRef: c.payoutRef,
      createdAt: c.createdAt,
      approvedAt: c.approvedAt,
      paidAt: c.paidAt,
      memberId: m.id,
      memberName: m.name,
      memberPhone: m.phone,
      memberCode: m.refCode,
      memberType: m.type,
      idNumber: m.idNumber,
      bankName: m.bankName,
      bankAccount: m.bankAccount,
      bankHolder: m.bankHolder,
    })
    .from(c)
    .innerJoin(m, eq(c.memberId, m.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(c.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    rate: Number(r.rate),
    createdAt: r.createdAt.toISOString(),
    approvedAt: r.approvedAt?.toISOString() ?? null,
    paidAt: r.paidAt?.toISOString() ?? null,
  }));
}
export type CommissionRow = Awaited<ReturnType<typeof listCommissions>>[number];

export async function commissionTotals() {
  const rows = await db
    .select({ status: schema.commissions.status, n: count(), sum: sql<number>`coalesce(sum(amount), 0)::bigint` })
    .from(schema.commissions)
    .groupBy(schema.commissions.status);
  return Object.fromEntries(rows.map((r) => [r.status, { n: r.n, sum: Number(r.sum) }])) as Partial<
    Record<string, { n: number; sum: number }>
  >;
}
