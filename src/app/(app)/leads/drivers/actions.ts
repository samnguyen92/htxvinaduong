"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { isDriverSignup } from "@/lib/driver-signups";
import { generateRefCode } from "@/lib/members";
import { todayVn, formatDate } from "@/lib/member-services-shared";
import { DRIVER_PROGRESS, type DriverProgressKey } from "@/lib/site/driver-page-shared";
import type { ActionResult } from "../../members/actions";

const Id = z.uuid();

function refresh() {
  revalidatePath("/leads", "layout");
  revalidatePath("/dashboard");
}

async function findSignup(id: string) {
  if (!Id.safeParse(id).success) return null;
  const [lead] = await db
    .select({ id: schema.leads.id, name: schema.leads.name, phone: schema.leads.phone, status: schema.leads.status })
    .from(schema.leads)
    .where(and(eq(schema.leads.id, id), isDriverSignup));
  return lead ?? null;
}

/** Đánh dấu / bỏ đánh dấu mốc "Đã nộp hồ sơ", "Đã nhận cọc" (ghi kèm ngày). */
export async function setDriverProgress(id: string, key: string, done: boolean): Promise<ActionResult> {
  await requireUser();
  const k = z.enum(Object.keys(DRIVER_PROGRESS) as [DriverProgressKey]).safeParse(key);
  const lead = await findSignup(id);
  if (!k.success || !lead) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const p = DRIVER_PROGRESS[k.data];
  const value = `${p.done} · ${formatDate(todayVn())}`;
  await db
    .update(schema.leads)
    .set({
      data: done
        ? sql`coalesce(${schema.leads.data}, '{}'::jsonb) || jsonb_build_object(${p.key}::text, ${value}::text)`
        : sql`coalesce(${schema.leads.data}, '{}'::jsonb) - ${p.key}::text`,
      // Đang "Mới đăng ký" mà đã có tiến độ thì chuyển sang "Đang xử lý hồ sơ".
      ...(done && lead.status === "new" ? { status: "contacted" as const } : {}),
    })
    .where(eq(schema.leads.id, id));
  refresh();
  return { ok: true, message: done ? `Đã đánh dấu: ${p.label}` : `Đã bỏ đánh dấu: ${p.label}` };
}

export async function saveDriverNote(id: string, note: string): Promise<ActionResult> {
  await requireUser();
  const lead = await findSignup(id);
  if (!lead) return { ok: false, error: "Không tìm thấy tài xế" };
  await db
    .update(schema.leads)
    .set({ note: note.trim().slice(0, 2000) || null })
    .where(eq(schema.leads.id, id));
  refresh();
  return { ok: true, message: "Đã lưu ghi chú" };
}

/**
 * Tạo tài khoản thành viên loại Tài xế (đã duyệt) từ phiếu đăng ký, kèm mật khẩu tạm hiện một lần.
 * Phiếu chuyển sang "Đã nhận vào HTX".
 */
export async function createDriverMember(id: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const lead = await findSignup(id);
  if (!lead) return { ok: false, error: "Không tìm thấy tài xế" };
  if (!lead.phone || !lead.name) return { ok: false, error: "Phiếu thiếu họ tên hoặc số điện thoại" };
  const exists = await db.query.members.findFirst({ where: eq(schema.members.phone, lead.phone), columns: { id: true } });
  if (exists) return { ok: false, error: "Số điện thoại này đã có tài khoản thành viên" };
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const password = Array.from({ length: 10 }, () => chars[randomInt(chars.length)]).join("");
  await db.insert(schema.members).values({
    name: lead.name,
    phone: lead.phone,
    passwordHash: await bcrypt.hash(password, 10),
    type: "driver",
    status: "active",
    approvedAt: new Date(),
    approvedBy: admin.id,
    refCode: await generateRefCode(),
    note: "Tạo từ trang đăng ký tài xế",
  });
  await db.update(schema.leads).set({ status: "won" }).where(eq(schema.leads.id, id));
  refresh();
  revalidatePath("/members", "layout");
  return { ok: true, message: "Đã tạo tài khoản thành viên tài xế", password };
}
