import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { ContractPayment, MemberType } from "@/db/schema";
import { todayVn } from "./member-services-shared";

// ---------- Mã hợp đồng / chuyến ----------

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Mã dễ đọc: HD-2701-K7QX (hợp đồng), CX-2701-... (chuyến). */
export async function generateCode(prefix: "HD" | "CX") {
  const ym = todayVn().slice(2, 7).replace("-", "");
  const table = prefix === "HD" ? schema.contracts : schema.trips;
  for (let i = 0; i < 20; i++) {
    const code = `${prefix}-${ym}-${Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("")}`;
    const [hit] = await db.select({ id: table.id }).from(table).where(eq(table.code, code)).limit(1);
    if (!hit) return code;
  }
  throw new Error("Không tạo được mã");
}

// ---------- Cài đặt chuyến đi ----------

export const TRIP_SETTINGS_KEY = "trip";
export const TripSettingsSchema = z.object({ defaultFeeRate: z.number().min(0).max(100) });
export type TripSettings = z.infer<typeof TripSettingsSchema>;

export async function getTripSettings(): Promise<TripSettings> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, TRIP_SETTINGS_KEY) });
  const p = TripSettingsSchema.safeParse(row?.value);
  return p.success ? p.data : { defaultFeeRate: 10 };
}

/** Thành viên đang hoạt động để chọn khi tạo hợp đồng / giao chuyến. */
export async function memberOptions() {
  const rows = await db
    .select({
      id: schema.members.id,
      name: schema.members.name,
      phone: schema.members.phone,
      type: schema.members.type,
      notify: sql<boolean>`${schema.members.notifyChatId} is not null`,
    })
    .from(schema.members)
    .where(eq(schema.members.status, "active"))
    .orderBy(asc(schema.members.name));
  return rows as { id: string; name: string; phone: string; type: MemberType; notify: boolean }[];
}
export type MemberOption = Awaited<ReturnType<typeof memberOptions>>[number];

// ---------- Hợp đồng ----------

function paymentView(p: ContractPayment, today: string) {
  return {
    id: p.id,
    label: p.label,
    dueDate: p.dueDate,
    amount: p.amount,
    paidAt: p.paidAt?.toISOString() ?? null,
    note: p.note,
    overdue: !p.paidAt && p.dueDate < today,
  };
}
export type PaymentView = ReturnType<typeof paymentView>;

async function paymentsFor(contractIds: string[]) {
  if (!contractIds.length) return new Map<string, PaymentView[]>();
  const today = todayVn();
  const rows = await db
    .select()
    .from(schema.contractPayments)
    .where(inArray(schema.contractPayments.contractId, contractIds))
    .orderBy(asc(schema.contractPayments.dueDate), asc(schema.contractPayments.createdAt));
  const map = new Map<string, PaymentView[]>();
  for (const r of rows) {
    const list = map.get(r.contractId) ?? [];
    list.push(paymentView(r, today));
    map.set(r.contractId, list);
  }
  return map;
}

function summarize(payments: PaymentView[]) {
  const unpaid = payments.filter((p) => !p.paidAt);
  return {
    paidSum: payments.filter((p) => p.paidAt).reduce((s, p) => s + p.amount, 0),
    unpaidSum: unpaid.reduce((s, p) => s + p.amount, 0),
    overdue: unpaid.filter((p) => p.overdue).length,
    nextDue: unpaid[0] ?? null,
  };
}

export const ContractFilter = z.object({
  status: z.enum(["pending", "active", "ended", "cancelled", "overdue", "expiring", "all"]).catch("all"),
  q: z.string().trim().max(100).catch(""),
});
export type ContractFilter = z.infer<typeof ContractFilter>;

export async function listContracts(f: ContractFilter) {
  const c = schema.contracts;
  const m = schema.members;
  const where: SQL[] = [];
  const today = todayVn();
  if (["pending", "active", "ended", "cancelled"].includes(f.status)) where.push(eq(c.status, f.status as "active"));
  if (f.status === "overdue") {
    where.push(
      sql`${c.status} <> 'cancelled' and exists (select 1 from ${schema.contractPayments} p where p.contract_id = ${c.id} and p.paid_at is null and p.due_date < ${today})`,
    );
  }
  if (f.status === "expiring") {
    where.push(eq(c.status, "active"), sql`${c.endDate} is not null and ${c.endDate} <= (${today}::date + 30)`);
  }
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(c.title, like), ilike(c.code, like), ilike(c.vehicle, like), ilike(m.name, like), ilike(m.phone, like))!);
  }
  const rows = await db
    .select({
      contract: c,
      memberName: m.name,
      memberPhone: m.phone,
      memberCode: m.refCode,
      service: sql<string | null>`${schema.siteServices.content}->'vi'->>'title'`,
      product: schema.products.name,
    })
    .from(c)
    .innerJoin(m, eq(c.memberId, m.id))
    .leftJoin(schema.siteServices, eq(c.serviceId, schema.siteServices.id))
    .leftJoin(schema.products, eq(c.productId, schema.products.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(c.createdAt))
    .limit(1000);
  const payments = await paymentsFor(rows.map((r) => r.contract.id));
  return rows.map(({ contract: x, ...r }) => {
    const ps = payments.get(x.id) ?? [];
    return {
      ...r,
      id: x.id,
      code: x.code,
      memberId: x.memberId,
      title: x.title,
      serviceId: x.serviceId,
      productId: x.productId,
      vehicle: x.vehicle,
      startDate: x.startDate,
      endDate: x.endDate,
      amount: x.amount,
      cycle: x.cycle,
      deposit: x.deposit,
      status: x.status,
      note: x.note,
      internalNote: x.internalNote,
      createdAt: x.createdAt.toISOString(),
      payments: ps,
      ...summarize(ps),
    };
  });
}
export type ContractRow = Awaited<ReturnType<typeof listContracts>>[number];

export async function contractCounts() {
  const today = todayVn();
  const [r] = await db
    .select({
      active: sql<number>`count(*) filter (where status = 'active')::int`,
      pending: sql<number>`count(*) filter (where status = 'pending')::int`,
      expiring: sql<number>`count(*) filter (where status = 'active' and end_date is not null and end_date <= (${today}::date + 30))::int`,
      overdue: sql<number>`count(*) filter (where status <> 'cancelled' and exists (select 1 from ${schema.contractPayments} p where p.contract_id = ${schema.contracts.id} and p.paid_at is null and p.due_date < ${today}))::int`,
    })
    .from(schema.contracts);
  return r ?? { active: 0, pending: 0, expiring: 0, overdue: 0 };
}

/** Dịch vụ và sản phẩm để chọn khi tạo hợp đồng. */
export async function catalogOptions() {
  const [services, products] = await Promise.all([
    db
      .select({ id: schema.siteServices.id, title: sql<string>`${schema.siteServices.content}->'vi'->>'title'` })
      .from(schema.siteServices)
      .orderBy(asc(schema.siteServices.sortOrder)),
    db.select({ id: schema.products.id, title: schema.products.name }).from(schema.products).orderBy(asc(schema.products.name)),
  ]);
  return { services, products };
}

/** Hợp đồng của một thành viên (không gồm ghi chú nội bộ). */
export async function memberContracts(memberId: string) {
  const rows = await db
    .select({
      contract: schema.contracts,
      service: sql<string | null>`${schema.siteServices.content}->'vi'->>'title'`,
      product: schema.products.name,
    })
    .from(schema.contracts)
    .leftJoin(schema.siteServices, eq(schema.contracts.serviceId, schema.siteServices.id))
    .leftJoin(schema.products, eq(schema.contracts.productId, schema.products.id))
    .where(eq(schema.contracts.memberId, memberId))
    .orderBy(sql`${schema.contracts.status} in ('active', 'pending') desc`, desc(schema.contracts.startDate));
  const payments = await paymentsFor(rows.map((r) => r.contract.id));
  return rows.map(({ contract: x, service, product }) => {
    const ps = payments.get(x.id) ?? [];
    return {
      id: x.id,
      code: x.code,
      title: x.title,
      item: product ?? service,
      vehicle: x.vehicle,
      startDate: x.startDate,
      endDate: x.endDate,
      amount: x.amount,
      cycle: x.cycle,
      deposit: x.deposit,
      status: x.status,
      note: x.note,
      payments: ps,
      ...summarize(ps),
    };
  });
}

// ---------- Chuyến đi ----------

export const TripFilter = z.object({
  status: z.enum(["assigned", "accepted", "declined", "completed", "cancelled", "upcoming", "all"]).catch("upcoming"),
  /** Tháng YYYY-MM (lọc theo giờ đón). */
  month: z.string().regex(/^\d{4}-\d{2}$/).optional().catch(undefined),
  q: z.string().trim().max(100).catch(""),
});
export type TripFilter = z.infer<typeof TripFilter>;

function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const start = new Date(`${month}-01T00:00:00+07:00`);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return [start, new Date(`${next}-01T00:00:00+07:00`)] as const;
}

export async function listTrips(f: TripFilter) {
  const t = schema.trips;
  const m = schema.members;
  const where: SQL[] = [];
  if (f.status === "upcoming") where.push(inArray(t.status, ["assigned", "accepted", "declined"]));
  else if (f.status !== "all") where.push(eq(t.status, f.status));
  if (f.month) {
    const [a, b] = monthRange(f.month);
    where.push(gte(t.pickupAt, a), lt(t.pickupAt, b));
  }
  if (f.q) {
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    where.push(
      or(ilike(t.code, like), ilike(t.pickup, like), ilike(t.dropoff, like), ilike(t.passengerName, like), ilike(t.passengerPhone, like), ilike(m.name, like))!,
    );
  }
  const rows = await db
    .select({ trip: t, memberName: m.name, memberPhone: m.phone })
    .from(t)
    .leftJoin(m, eq(t.memberId, m.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(f.status === "upcoming" ? asc(t.pickupAt) : desc(t.pickupAt))
    .limit(1000);
  return rows.map(({ trip: x, memberName, memberPhone }) => ({
    id: x.id,
    code: x.code,
    memberId: x.memberId,
    memberName,
    memberPhone,
    pickup: x.pickup,
    dropoff: x.dropoff,
    pickupAt: x.pickupAt.toISOString(),
    passengerName: x.passengerName,
    passengerPhone: x.passengerPhone,
    passengers: x.passengers,
    vehicleType: x.vehicleType,
    price: x.price,
    feeRate: Number(x.feeRate),
    fee: x.fee,
    status: x.status,
    note: x.note,
    internalNote: x.internalNote,
    declineReason: x.declineReason,
    acceptedAt: x.acceptedAt?.toISOString() ?? null,
    completedAt: x.completedAt?.toISOString() ?? null,
  }));
}
export type TripRow = Awaited<ReturnType<typeof listTrips>>[number];

export async function tripCounts() {
  const [r] = await db
    .select({
      assigned: sql<number>`count(*) filter (where status = 'assigned')::int`,
      accepted: sql<number>`count(*) filter (where status = 'accepted')::int`,
      declined: sql<number>`count(*) filter (where status = 'declined')::int`,
    })
    .from(schema.trips);
  return r ?? { assigned: 0, accepted: 0, declined: 0 };
}

/** Chuyến của tài xế: số điện thoại khách chỉ có khi tài xế đã nhận chuyến. */
export async function memberTrips(memberId: string) {
  const rows = await db
    .select()
    .from(schema.trips)
    .where(eq(schema.trips.memberId, memberId))
    .orderBy(desc(schema.trips.pickupAt))
    .limit(500);
  return rows.map((x) => ({
    id: x.id,
    code: x.code,
    pickup: x.pickup,
    dropoff: x.dropoff,
    pickupAt: x.pickupAt.toISOString(),
    passengerName: x.passengerName,
    passengerPhone: x.status === "accepted" || x.status === "completed" ? x.passengerPhone : null,
    passengers: x.passengers,
    vehicleType: x.vehicleType,
    price: x.price,
    fee: x.fee,
    feeRate: Number(x.feeRate),
    status: x.status,
    note: x.note,
    completedAt: x.completedAt?.toISOString() ?? null,
  }));
}
export type MemberTrip = Awaited<ReturnType<typeof memberTrips>>[number];

/** Việc cần thành viên chú ý (trang Tổng quan): chuyến chờ nhận, kỳ thanh toán quá hạn / sắp đến hạn. */
export async function memberAttention(memberId: string) {
  const today = todayVn();
  const [trips, pays] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.trips)
      .where(and(eq(schema.trips.memberId, memberId), eq(schema.trips.status, "assigned"))),
    db
      .select({
        overdue: sql<number>`count(*) filter (where ${schema.contractPayments.dueDate} < ${today})::int`,
        soon: sql<number>`count(*) filter (where ${schema.contractPayments.dueDate} >= ${today} and ${schema.contractPayments.dueDate} <= (${today}::date + 7))::int`,
      })
      .from(schema.contractPayments)
      .innerJoin(schema.contracts, eq(schema.contractPayments.contractId, schema.contracts.id))
      .where(
        and(
          eq(schema.contracts.memberId, memberId),
          inArray(schema.contracts.status, ["active", "pending"]),
          isNull(schema.contractPayments.paidAt),
        ),
      ),
  ]);
  return { tripsToAccept: trips[0]?.n ?? 0, overdue: pays[0]?.overdue ?? 0, dueSoon: pays[0]?.soon ?? 0 };
}
