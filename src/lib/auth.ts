import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { UserRole } from "@/db/schema";
import { getSession } from "./session";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
};

/** Lấy người dùng hiện tại (hoặc null). Được cache trong một request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session) return null;
  const user = await db.query.users.findFirst({
    where: eq(schema.users.id, session.userId),
    columns: { id: true, email: true, name: true, role: true, active: true },
  });
  if (!user || !user.active) return null;
  return { id: user.id, email: user.email, name: user.name, role: user.role };
});

/** Bắt buộc đăng nhập; chuyển về /login nếu chưa. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Bắt buộc quyền admin. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard?denied=1");
  return user;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Quản trị viên",
  staff: "Nhân viên",
};
