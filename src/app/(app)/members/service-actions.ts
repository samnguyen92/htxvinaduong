"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { NOTIFY_RESULT_TEXT, notifyTrip } from "@/lib/member-notify";
import { TRIP_SETTINGS_KEY, TripSettingsSchema, generateCode } from "@/lib/member-services";
import { buildSchedule, tripFee } from "@/lib/member-services-shared";
import type { ActionResult } from "./actions";

const Id = z.uuid();
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ");
const Money = z.number().int().min(0, "Số tiền không hợp lệ").max(1e12);
const OptId = z.union([Id, z.literal("")]).transform((v) => v || null);
const Text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

function refresh() {
  revalidatePath("/members", "layout");
  revalidatePath("/thanh-vien", "layout");
}

async function activeMember(id: string) {
  const m = await db.query.members.findFirst({ where: eq(schema.members.id, id), columns: { status: true } });
  return m?.status === "active";
}

// ---------- Hợp đồng ----------

const ContractInput = z
  .object({
    id: Id.optional(),
    memberId: Id,
    title: z.string().trim().min(3, "Nhập tên hợp đồng").max(160),
    serviceId: OptId,
    productId: OptId,
    vehicle: Text(80),
    startDate: Day,
    endDate: z.union([Day, z.literal("")]).transform((v) => v || null),
    amount: Money,
    cycle: z.enum(["monthly", "once"]),
    deposit: Money,
    status: z.enum(["pending", "active", "ended", "cancelled"]),
    note: Text(2000),
    internalNote: Text(2000),
    /** Tạo mới: tự lập lịch thanh toán. */
    autoSchedule: z.boolean().default(true),
  })
  .refine((v) => !v.endDate || v.endDate > v.startDate, { message: "Ngày kết thúc phải sau ngày bắt đầu", path: ["endDate"] });

export async function saveContract(input: z.input<typeof ContractInput>): Promise<ActionResult> {
  const admin = await requireAdmin();
  const p = ContractInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { id, autoSchedule, ...v } = p.data;
  if (id) {
    const [row] = await db.update(schema.contracts).set(v).where(eq(schema.contracts.id, id)).returning({ id: schema.contracts.id });
    if (!row) return { ok: false, error: "Không tìm thấy hợp đồng" };
    refresh();
    return { ok: true, message: "Đã lưu hợp đồng" };
  }
  if (!(await activeMember(v.memberId))) return { ok: false, error: "Thành viên không còn hoạt động" };
  const code = await generateCode("HD");
  await db.transaction(async (tx) => {
    const [c] = await tx
      .insert(schema.contracts)
      .values({ ...v, code, createdBy: admin.id })
      .returning({ id: schema.contracts.id });
    const plan = autoSchedule ? buildSchedule(v) : [];
    if (plan.length) await tx.insert(schema.contractPayments).values(plan.map((x) => ({ ...x, contractId: c!.id })));
  });
  refresh();
  return { ok: true, message: `Đã tạo hợp đồng ${code}` };
}

export async function deleteContract(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.delete(schema.contracts).where(eq(schema.contracts.id, id));
  refresh();
  return { ok: true, message: "Đã xoá hợp đồng" };
}

const PaymentInput = z.object({
  id: Id.optional(),
  contractId: Id,
  label: z.string().trim().min(1, "Nhập tên kỳ").max(80),
  dueDate: Day,
  amount: Money.min(1, "Nhập số tiền"),
  note: Text(500),
});

export async function savePayment(input: z.input<typeof PaymentInput>): Promise<ActionResult> {
  await requireAdmin();
  const p = PaymentInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { id, contractId, ...v } = p.data;
  if (id) {
    await db
      .update(schema.contractPayments)
      .set(v)
      .where(and(eq(schema.contractPayments.id, id), eq(schema.contractPayments.contractId, contractId)));
  } else {
    const c = await db.query.contracts.findFirst({ where: eq(schema.contracts.id, contractId), columns: { id: true } });
    if (!c) return { ok: false, error: "Không tìm thấy hợp đồng" };
    await db.insert(schema.contractPayments).values({ ...v, contractId });
  }
  refresh();
  return { ok: true, message: "Đã lưu kỳ thanh toán" };
}

export async function setPaymentPaid(id: string, paid: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db
    .update(schema.contractPayments)
    .set({ paidAt: paid ? new Date() : null })
    .where(eq(schema.contractPayments.id, id));
  refresh();
  return { ok: true, message: paid ? "Đã ghi nhận đã thanh toán" : "Đã chuyển về chưa thanh toán" };
}

export async function deletePayment(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.delete(schema.contractPayments).where(eq(schema.contractPayments.id, id));
  refresh();
  return { ok: true, message: "Đã xoá kỳ thanh toán" };
}

/** Xoá các kỳ chưa trả rồi lập lại lịch theo thông tin hợp đồng hiện tại (giữ các kỳ đã trả). */
export async function rebuildSchedule(contractId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(contractId).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const c = await db.query.contracts.findFirst({ where: eq(schema.contracts.id, contractId) });
  if (!c) return { ok: false, error: "Không tìm thấy hợp đồng" };
  const paidDays = new Set(
    (
      await db.query.contractPayments.findMany({
        where: eq(schema.contractPayments.contractId, contractId),
        columns: { dueDate: true, paidAt: true },
      })
    )
      .filter((x) => x.paidAt)
      .map((x) => x.dueDate),
  );
  const plan = buildSchedule(c).filter((x) => !paidDays.has(x.dueDate));
  await db.transaction(async (tx) => {
    await tx
      .delete(schema.contractPayments)
      .where(and(eq(schema.contractPayments.contractId, contractId), isNull(schema.contractPayments.paidAt)));
    if (plan.length) await tx.insert(schema.contractPayments).values(plan.map((x) => ({ ...x, contractId })));
  });
  refresh();
  return { ok: true, message: `Đã lập lại lịch: ${plan.length} kỳ chưa trả` };
}

// ---------- Chuyến đi ----------

const TripInput = z.object({
  id: Id.optional(),
  memberId: OptId,
  pickup: z.string().trim().min(2, "Nhập điểm đón").max(200),
  dropoff: z.string().trim().min(2, "Nhập điểm đến").max(200),
  /** "YYYY-MM-DDTHH:mm" theo giờ Việt Nam. */
  pickupAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Nhập giờ đón"),
  passengerName: Text(80),
  passengerPhone: Text(20),
  passengers: z.number().int().min(1).max(60).nullable(),
  vehicleType: Text(60),
  price: Money,
  feeRate: z.number().min(0).max(100),
  note: Text(1000),
  internalNote: Text(1000),
});

export async function saveTrip(input: z.input<typeof TripInput>): Promise<ActionResult> {
  const admin = await requireAdmin();
  const p = TripInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { id, pickupAt, ...v } = p.data;
  const at = new Date(`${pickupAt}:00+07:00`);
  if (Number.isNaN(at.getTime())) return { ok: false, error: "Giờ đón không hợp lệ" };
  if (v.memberId && !(await activeMember(v.memberId))) return { ok: false, error: "Tài xế không còn hoạt động" };
  const values = { ...v, pickupAt: at, fee: tripFee(v.price, v.feeRate) };

  if (id) {
    const t = await db.query.trips.findFirst({ where: eq(schema.trips.id, id) });
    if (!t) return { ok: false, error: "Không tìm thấy chuyến" };
    const open = t.status !== "completed" && t.status !== "cancelled";
    // Đổi tài xế (hoặc giao lại sau khi bị từ chối): chuyến về "chờ tài xế nhận".
    const reassigned = open && (v.memberId !== t.memberId || (t.status === "declined" && !!v.memberId));
    const [saved] = await db
      .update(schema.trips)
      .set({ ...values, ...(reassigned ? { status: "assigned" as const, acceptedAt: null, declineReason: null } : {}) })
      .where(eq(schema.trips.id, id))
      .returning();
    refresh();
    if (!saved) return { ok: false, error: "Không tìm thấy chuyến" };
    // Báo tài xế: tài xế mới được giao; tài xế cũ (đang giữ chuyến) bị gỡ; chuyến đổi giờ / chỗ / giá.
    if (reassigned) {
      if (t.memberId && t.memberId !== v.memberId && (t.status === "assigned" || t.status === "accepted")) {
        await notifyTrip({ ...t }, "cancelled");
      }
      if (!saved.memberId) return { ok: true, message: "Đã lưu, chuyến chưa giao tài xế" };
      return { ok: true, message: `Đã giao lại chuyến · ${NOTIFY_RESULT_TEXT[await notifyTrip(saved, "assigned")]}` };
    }
    const changed =
      t.pickupAt.getTime() !== saved.pickupAt.getTime() ||
      t.pickup !== saved.pickup ||
      t.dropoff !== saved.dropoff ||
      t.price !== saved.price ||
      t.fee !== saved.fee;
    if (changed && saved.memberId && (saved.status === "assigned" || saved.status === "accepted")) {
      return { ok: true, message: `Đã lưu chuyến · ${NOTIFY_RESULT_TEXT[await notifyTrip(saved, "changed")]}` };
    }
    return { ok: true, message: "Đã lưu chuyến" };
  }
  const code = await generateCode("CX");
  const [created] = await db
    .insert(schema.trips)
    .values({ ...values, code, createdBy: admin.id })
    .returning();
  refresh();
  if (!created!.memberId) return { ok: true, message: `Đã tạo chuyến ${code} (chưa giao tài xế)` };
  return { ok: true, message: `Đã tạo chuyến ${code} · ${NOTIFY_RESULT_TEXT[await notifyTrip(created!, "assigned")]}` };
}

/** Nhân viên đổi trạng thái: hoàn thành thay tài xế, huỷ, mở lại. */
export async function setTripStatus(id: string, status: string): Promise<ActionResult> {
  await requireAdmin();
  const s = z.enum(["assigned", "completed", "cancelled"]).safeParse(status);
  if (!Id.safeParse(id).success || !s.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const t = await db.query.trips.findFirst({ where: eq(schema.trips.id, id) });
  if (!t) return { ok: false, error: "Không tìm thấy chuyến" };
  if (s.data === "completed" && !t.memberId) return { ok: false, error: "Chuyến chưa giao tài xế" };
  const [saved] = await db
    .update(schema.trips)
    .set({
      status: s.data,
      completedAt: s.data === "completed" ? new Date() : null,
      ...(s.data === "assigned" ? { acceptedAt: null, declineReason: null } : {}),
    })
    .where(eq(schema.trips.id, id))
    .returning();
  refresh();
  const msg = { assigned: "Đã mở lại chuyến", completed: "Đã đánh dấu hoàn thành", cancelled: "Đã huỷ chuyến" };
  // Huỷ chuyến tài xế đang giữ, hoặc mở lại chuyến đã giao: nhắn tài xế.
  const notice =
    s.data === "cancelled" && (t.status === "assigned" || t.status === "accepted")
      ? "cancelled"
      : s.data === "assigned" && saved?.memberId
        ? "assigned"
        : null;
  if (notice && saved?.memberId) return { ok: true, message: `${msg[s.data]} · ${NOTIFY_RESULT_TEXT[await notifyTrip(saved, notice)]}` };
  return { ok: true, message: msg[s.data] };
}

export async function deleteTrips(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  const p = z.array(Id).min(1).max(500).safeParse(ids);
  if (!p.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.delete(schema.trips).where(inArray(schema.trips.id, p.data));
  refresh();
  return { ok: true, message: "Đã xoá chuyến" };
}

export async function saveTripSettings(input: { defaultFeeRate: number }): Promise<ActionResult> {
  await requireAdmin();
  const p = TripSettingsSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "% phí không hợp lệ" };
  await db
    .insert(schema.settings)
    .values({ key: TRIP_SETTINGS_KEY, value: p.data })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: p.data } });
  refresh();
  return { ok: true, message: "Đã lưu % phí mặc định" };
}
