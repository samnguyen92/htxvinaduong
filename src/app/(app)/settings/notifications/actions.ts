"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { sendPush } from "@/lib/push";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const SubSchema = z.object({
  endpoint: z.url().max(2000),
  p256dh: z.string().min(10).max(200),
  auth: z.string().min(8).max(100),
  device: z.string().max(80).optional(),
});

/** Lưu (hoặc cập nhật) thiết bị nhận thông báo của người đang đăng nhập. */
export async function savePushSubscription(input: z.infer<typeof SubSchema>): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = SubSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Dữ liệu đăng ký thông báo không hợp lệ" };
  const s = parsed.data;
  await db
    .insert(schema.pushSubscriptions)
    .values({ userId: user.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, device: s.device })
    // Cùng một trình duyệt đăng nhập tài khoản khác thì chuyển thiết bị sang tài khoản đó.
    .onConflictDoUpdate({
      target: schema.pushSubscriptions.endpoint,
      set: { userId: user.id, p256dh: s.p256dh, auth: s.auth, device: s.device },
    });
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<ActionResult> {
  const user = await requireUser();
  await db
    .delete(schema.pushSubscriptions)
    .where(and(eq(schema.pushSubscriptions.userId, user.id), eq(schema.pushSubscriptions.endpoint, endpoint)));
  return { ok: true };
}

export async function removeDevice(id: string): Promise<ActionResult> {
  const user = await requireUser();
  await db
    .delete(schema.pushSubscriptions)
    .where(and(eq(schema.pushSubscriptions.userId, user.id), eq(schema.pushSubscriptions.id, id)));
  return { ok: true, message: "Đã gỡ thiết bị" };
}

export async function sendTestPush(): Promise<ActionResult> {
  const user = await requireUser();
  const r = await sendPush(
    {
      title: "Thông báo thử · Vinaduong",
      body: `Chào ${user.name}, thiết bị này sẽ nhận thông báo khi có khách cần nhân viên.`,
      url: "/settings/notifications",
      tag: "test",
    },
    [user.id],
  );
  if (!r.sent) return { ok: false, error: "Chưa gửi được: chưa có thiết bị nào của bạn bật thông báo, hoặc thiết bị đã gỡ quyền." };
  return { ok: true, message: `Đã gửi tới ${r.sent} thiết bị${r.failed ? `, ${r.failed} thiết bị lỗi` : ""}` };
}
