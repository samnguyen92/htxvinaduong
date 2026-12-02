"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, ne } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const CreateUserSchema = z.object({
  name: z.string().trim().min(2, "Tên tối thiểu 2 ký tự"),
  email: z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ")),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
  role: z.enum(["admin", "staff"]),
});

export async function createUser(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = CreateUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };

  const exists = await db.query.users.findFirst({
    where: eq(schema.users.email, parsed.data.email),
    columns: { id: true },
  });
  if (exists) return { ok: false, error: "Email này đã được sử dụng" };

  await db.insert(schema.users).values({
    name: parsed.data.name,
    email: parsed.data.email,
    role: parsed.data.role,
    passwordHash: await bcrypt.hash(parsed.data.password, 10),
  });
  revalidatePath("/settings/users");
  return { ok: true, message: `Đã tạo tài khoản ${parsed.data.email}` };
}

/** Không cho phép làm hệ thống mất admin cuối cùng đang hoạt động. */
async function isLastActiveAdmin(userId: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.users)
    .where(
      and(eq(schema.users.role, "admin"), eq(schema.users.active, true), ne(schema.users.id, userId)),
    );
  return n === 0;
}

export async function updateUser(
  userId: string,
  patch: { role?: "admin" | "staff"; active?: boolean },
): Promise<ActionResult> {
  const me = await requireAdmin();
  const target = await db.query.users.findFirst({ where: eq(schema.users.id, userId) });
  if (!target) return { ok: false, error: "Không tìm thấy người dùng" };

  const demoting = patch.role === "staff" && target.role === "admin";
  const disabling = patch.active === false && target.active;
  if (userId === me.id && (demoting || disabling)) {
    return { ok: false, error: "Bạn không thể tự khoá hoặc hạ quyền chính mình" };
  }
  if (target.role === "admin" && (demoting || disabling) && (await isLastActiveAdmin(userId))) {
    return { ok: false, error: "Hệ thống cần ít nhất một quản trị viên đang hoạt động" };
  }

  await db.update(schema.users).set(patch).where(eq(schema.users.id, userId));
  revalidatePath("/settings/users");
  return { ok: true };
}

export async function resetPassword(userId: string, password: string): Promise<ActionResult> {
  await requireAdmin();
  if (password.length < 8) return { ok: false, error: "Mật khẩu tối thiểu 8 ký tự" };
  await db
    .update(schema.users)
    .set({ passwordHash: await bcrypt.hash(password, 10) })
    .where(eq(schema.users.id, userId));
  return { ok: true, message: "Đã đặt lại mật khẩu" };
}
