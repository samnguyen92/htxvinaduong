"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin, requireUser } from "@/lib/auth";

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
});

export async function updateLead(input: z.input<typeof LeadSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = LeadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { id, ...v } = parsed.data;
  await db
    .update(schema.leads)
    .set({ ...v, name: v.name || null, phone: v.phone || null, note: v.note || null, updatedAt: new Date() })
    .where(eq(schema.leads.id, id));
  revalidatePath("/leads");
  return { ok: true, message: "Đã lưu" };
}

export async function setLeadStatus(id: string, status: string): Promise<ActionResult> {
  await requireUser();
  const s = z.enum(["new", "contacted", "won", "lost"]).safeParse(status);
  if (!z.uuid().safeParse(id).success || !s.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.update(schema.leads).set({ status: s.data, updatedAt: new Date() }).where(eq(schema.leads.id, id));
  revalidatePath("/leads");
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
