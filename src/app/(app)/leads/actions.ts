"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { syncCommission } from "@/lib/members";
import { REF_CODE_RE, normalizePhone } from "@/lib/members-shared";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const LeadSchema = z.object({
  id: z.uuid(),
  type: z.enum(["driver_rent", "owner_join", "company_rent", "other"]),
  status: z.enum(["new", "contacted", "won", "lost"]),
  name: z.string().trim().max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => !v || /^[0-9+ .-]{8,20}$/.test(v), "Số điện thoại không hợp lệ"),
  note: z.string().trim().max(2000),
  /** Mã giới thiệu của thành viên; để trống = không có người giới thiệu. */
  refCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => !v || REF_CODE_RE.test(v), "Mã giới thiệu gồm 6 ký tự"),
  /** Giá trị đơn (đồng), chuỗi số có thể có dấu chấm. */
  orderValue: z
    .string()
    .trim()
    .transform((v) => v.replace(/[.,\s]/g, ""))
    .refine((v) => !v || /^\d{1,12}$/.test(v), "Giá trị đơn không hợp lệ"),
});

export async function updateLead(input: z.input<typeof LeadSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = LeadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { id, refCode, orderValue, ...v } = parsed.data;
  let referrerId: string | null = null;
  if (refCode) {
    const m = await db.query.members.findFirst({
      where: eq(schema.members.refCode, refCode),
      columns: { id: true, phone: true, status: true },
    });
    if (!m) return { ok: false, error: `Không có thành viên mã ${refCode}` };
    if (m.status !== "active") return { ok: false, error: `Thành viên mã ${refCode} chưa được duyệt hoặc đã bị khoá` };
    if (v.phone && m.phone === normalizePhone(v.phone)) return { ok: false, error: "Thành viên không thể tự giới thiệu chính mình" };
    referrerId = m.id;
  }
  if (v.status === "won" && referrerId && !orderValue) {
    return { ok: false, error: "Khách có người giới thiệu: nhập giá trị đơn để tính hoa hồng" };
  }
  await db
    .update(schema.leads)
    .set({
      ...v,
      name: v.name || null,
      phone: v.phone || null,
      note: v.note || null,
      referrerId,
      orderValue: orderValue ? Number(orderValue) : null,
      updatedAt: new Date(),
    })
    .where(eq(schema.leads.id, id));
  await syncCommission(id);
  revalidatePath("/leads");
  revalidatePath("/members", "layout");
  return { ok: true, message: "Đã lưu" };
}

export async function setLeadStatus(id: string, status: string): Promise<ActionResult> {
  await requireUser();
  const s = z.enum(["new", "contacted", "won", "lost"]).safeParse(status);
  if (!z.uuid().safeParse(id).success || !s.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.update(schema.leads).set({ status: s.data, updatedAt: new Date() }).where(eq(schema.leads.id, id));
  await syncCommission(id);
  revalidatePath("/leads");
  revalidatePath("/members", "layout");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteLead(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Không tìm thấy" };
  await db.delete(schema.leads).where(eq(schema.leads.id, id));
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  return { ok: true, message: "Đã xoá khách tiềm năng" };
}
