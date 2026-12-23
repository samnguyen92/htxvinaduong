"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { REFERRAL_SETTINGS_KEY, ReferralSettingsSchema } from "@/lib/members";
import { MEMBER_TYPES, commissionAmount } from "@/lib/members-shared";

export type ActionResult = { ok: true; message?: string; password?: string } | { ok: false; error: string };

function refresh() {
  revalidatePath("/members", "layout");
  revalidatePath("/leads");
}

const Id = z.uuid();

// ---------- Thành viên ----------

export async function setMemberStatus(id: string, status: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const s = z.enum(["active", "locked", "rejected", "pending"]).safeParse(status);
  if (!Id.safeParse(id).success || !s.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const m = await db.query.members.findFirst({ where: eq(schema.members.id, id), columns: { approvedAt: true } });
  if (!m) return { ok: false, error: "Không tìm thấy thành viên" };
  await db
    .update(schema.members)
    .set({
      status: s.data,
      ...(s.data === "active" && !m.approvedAt ? { approvedAt: new Date(), approvedBy: admin.id } : {}),
    })
    .where(eq(schema.members.id, id));
  refresh();
  const msg = { active: "Đã duyệt / mở khoá", locked: "Đã khoá tài khoản", rejected: "Đã từ chối", pending: "Đã chuyển về chờ duyệt" };
  return { ok: true, message: msg[s.data] };
}

const MemberEdit = z.object({
  id: Id,
  name: z.string().trim().min(2, "Nhập họ tên").max(80),
  type: z.enum(MEMBER_TYPES),
  note: z.string().trim().max(2000),
});

export async function updateMember(input: z.input<typeof MemberEdit>): Promise<ActionResult> {
  await requireAdmin();
  const p = MemberEdit.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { id, ...v } = p.data;
  await db
    .update(schema.members)
    .set({ ...v, note: v.note || null })
    .where(eq(schema.members.id, id));
  refresh();
  return { ok: true, message: "Đã lưu" };
}

/** Tạo mật khẩu tạm mới, hiện một lần cho quản trị viên báo lại thành viên. */
export async function resetMemberPassword(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const password = Array.from({ length: 10 }, () => chars[randomInt(chars.length)]).join("");
  const r = await db
    .update(schema.members)
    .set({ passwordHash: await bcrypt.hash(password, 10) })
    .where(eq(schema.members.id, id))
    .returning({ id: schema.members.id });
  if (!r.length) return { ok: false, error: "Không tìm thấy thành viên" };
  return { ok: true, message: "Đã đặt lại mật khẩu", password };
}

export async function deleteMember(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const paid = await db.query.commissions.findFirst({
    where: and(eq(schema.commissions.memberId, id), inArray(schema.commissions.status, ["approved", "paid"])),
    columns: { id: true },
  });
  if (paid) return { ok: false, error: "Thành viên đã có hoa hồng được duyệt / chi trả: hãy khoá tài khoản thay vì xoá." };
  await db.delete(schema.members).where(eq(schema.members.id, id));
  refresh();
  return { ok: true, message: "Đã xoá thành viên" };
}

// ---------- Hoa hồng ----------

const Ids = z.array(Id).min(1, "Chọn ít nhất một khoản").max(500);

/** Chuyển trạng thái nhiều khoản. Đánh dấu "Đã chi trả" cần mã chuyển khoản / đợt chi. */
export async function setCommissionStatus(ids: string[], status: string, payoutRef = ""): Promise<ActionResult> {
  await requireAdmin();
  const p = Ids.safeParse(ids);
  const s = z.enum(["pending", "approved", "paid", "cancelled"]).safeParse(status);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  if (!s.success) return { ok: false, error: "Trạng thái không hợp lệ" };
  const rows = await db
    .select({ id: schema.commissions.id, status: schema.commissions.status })
    .from(schema.commissions)
    .where(inArray(schema.commissions.id, p.data));
  // Thứ tự hợp lệ: chờ duyệt → đã duyệt → đã chi trả; huỷ được khi chưa chi trả; đã chi trả không đổi được.
  const allowed: Record<string, string[]> = {
    approved: ["pending"],
    paid: ["approved"],
    cancelled: ["pending", "approved"],
    pending: ["approved", "cancelled"],
  };
  const ok = rows.filter((r) => allowed[s.data]!.includes(r.status)).map((r) => r.id);
  if (!ok.length) {
    const hint = { approved: "Chờ duyệt", paid: "Đã duyệt", cancelled: "Chờ duyệt / Đã duyệt", pending: "Đã duyệt / Huỷ" }[s.data];
    return { ok: false, error: `Chỉ áp dụng cho khoản đang ở trạng thái ${hint}` };
  }
  const now = new Date();
  await db
    .update(schema.commissions)
    .set({
      status: s.data,
      ...(s.data === "approved" ? { approvedAt: now } : {}),
      ...(s.data === "paid" ? { paidAt: now, payoutRef: payoutRef.trim().slice(0, 100) || null } : {}),
      ...(s.data === "pending" ? { approvedAt: null } : {}),
    })
    .where(inArray(schema.commissions.id, ok));
  refresh();
  const skipped = p.data.length - ok.length;
  return { ok: true, message: `Đã cập nhật ${ok.length} khoản${skipped ? ` (bỏ qua ${skipped} khoản không hợp lệ)` : ""}` };
}

const CommissionEdit = z.object({
  id: Id,
  rate: z.coerce.number().min(0, "% từ 0 đến 100").max(100, "% từ 0 đến 100"),
  baseAmount: z.coerce.number().int().min(0).max(1e12),
  note: z.string().trim().max(500),
});

export async function updateCommission(input: z.input<typeof CommissionEdit>): Promise<ActionResult> {
  await requireAdmin();
  const p = CommissionEdit.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const c = await db.query.commissions.findFirst({ where: eq(schema.commissions.id, p.data.id) });
  if (!c) return { ok: false, error: "Không tìm thấy khoản hoa hồng" };
  if (c.status === "paid") return { ok: false, error: "Khoản đã chi trả không sửa được" };
  const rate = Math.round(p.data.rate * 100) / 100;
  await db
    .update(schema.commissions)
    .set({ rate, baseAmount: p.data.baseAmount, amount: commissionAmount(p.data.baseAmount, rate), note: p.data.note || null })
    .where(eq(schema.commissions.id, c.id));
  // Giữ giá trị đơn trên phiếu khách khớp với khoản hoa hồng.
  if (c.leadId) await db.update(schema.leads).set({ orderValue: p.data.baseAmount }).where(eq(schema.leads.id, c.leadId));
  refresh();
  return { ok: true, message: "Đã lưu" };
}

// ---------- Tỷ lệ hoa hồng ----------

const Rate = z.union([z.literal(""), z.coerce.number().min(0).max(100)]);
const RatesSchema = z.object({
  defaultRate: z.coerce.number().min(0, "% từ 0 đến 100").max(100, "% từ 0 đến 100"),
  services: z.array(z.object({ id: Id, rate: Rate })).max(500),
  products: z.array(z.object({ id: Id, rate: Rate })).max(2000),
});

export async function saveRates(input: z.input<typeof RatesSchema>): Promise<ActionResult> {
  await requireAdmin();
  const p = RatesSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "% hoa hồng phải là số từ 0 đến 100" };
  const value = ReferralSettingsSchema.parse({ defaultRate: Math.round(p.data.defaultRate * 100) / 100 });
  const round = (r: number | "") => (r === "" ? null : Math.round(r * 100) / 100);
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.settings)
      .values({ key: REFERRAL_SETTINGS_KEY, value })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
    for (const s of p.data.services) {
      await tx.update(schema.siteServices).set({ commissionRate: round(s.rate) }).where(eq(schema.siteServices.id, s.id));
    }
    for (const x of p.data.products) {
      await tx.update(schema.products).set({ commissionRate: round(x.rate) }).where(eq(schema.products.id, x.id));
    }
  });
  refresh();
  return { ok: true, message: "Đã lưu % hoa hồng. Khoản đã ghi nhận giữ nguyên % cũ." };
}
