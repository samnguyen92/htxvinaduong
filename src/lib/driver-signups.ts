import "server-only";
import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { DRIVER_SIGNUP_NEED } from "@/lib/site/driver-page-shared";

/** Phiếu khách tạo từ form trang "Đăng ký tài xế". */
export const isDriverSignup = sql`${schema.leads.data}->>'Nhu cầu' = ${DRIVER_SIGNUP_NEED}`;

export const DriverFilter = z.object({
  status: z.enum(["new", "contacted", "won", "lost", "all"]).catch("all"),
  q: z.string().trim().max(100).catch(""),
});
export type DriverFilter = z.infer<typeof DriverFilter>;

export async function listDriverSignups(f: DriverFilter, limit = 300) {
  const l = schema.leads;
  const where: SQL[] = [isDriverSignup];
  if (f.status !== "all") where.push(eq(l.status, f.status));
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(l.name, like), ilike(l.phone, like), ilike(l.note, like))!);
  }
  const referrer = schema.members;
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
      referrerName: referrer.name,
      referrerCode: referrer.refCode,
    })
    .from(l)
    .leftJoin(referrer, eq(l.referrerId, referrer.id))
    .where(and(...where))
    .orderBy(desc(l.createdAt))
    .limit(limit);

  // Tài xế đã có tài khoản thành viên chưa (theo số điện thoại).
  const phones = [...new Set(rows.map((r) => r.phone).filter((p): p is string => Boolean(p)))];
  const accounts = phones.length
    ? await db
        .select({ id: schema.members.id, phone: schema.members.phone, status: schema.members.status, type: schema.members.type })
        .from(schema.members)
        .where(sql`${schema.members.phone} in ${phones}`)
    : [];
  return rows.map((r) => ({
    ...r,
    data: (r.data ?? {}) as Record<string, string>,
    createdAt: r.createdAt.toISOString(),
    account: accounts.find((a) => a.phone === r.phone) ?? null,
  }));
}
export type DriverSignupRow = Awaited<ReturnType<typeof listDriverSignups>>[number];

export async function driverSignupCounts() {
  const rows = await db.select({ status: schema.leads.status, n: count() }).from(schema.leads).where(isDriverSignup).groupBy(schema.leads.status);
  const get = (s: string) => rows.find((r) => r.status === s)?.n ?? 0;
  return { new: get("new"), contacted: get("contacted"), won: get("won"), lost: get("lost") };
}
