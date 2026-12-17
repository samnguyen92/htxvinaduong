"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { NOTIFY_EVENTS } from "@/lib/labels";
import { readConfig } from "@/lib/channels/store";
import type { TelegramConfig } from "@/lib/channels/types";
import { createLinkCode, ensureTelegramWebhook, sendTestToGroup } from "@/lib/notify-groups";
import { createStaffLink, unlinkStaffTelegram } from "@/lib/telegram-staff";
import { sendPush } from "@/lib/push";
import { channelType, customerIntent } from "@/db/schema";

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

// ---------- Nhóm Telegram / Zalo nhận báo (chỉ quản trị viên) ----------

/** Tạo mã liên kết nhóm mới (dùng một lần, 30 phút). */
export async function createGroupLinkCode(): Promise<ActionResult & { code?: string; expiresAt?: number }> {
  await requireAdmin();
  const [telegramChannel, zaloBotChannel] = await Promise.all([
    db.query.channels.findFirst({ where: eq(schema.channels.type, "telegram") }),
    db.query.channels.findFirst({ where: eq(schema.channels.type, "zalo_bot") }),
  ]);
  if (!telegramChannel && !zaloBotChannel) {
    return { ok: false, error: "Chưa kết nối bot Telegram hoặc Zalo Bot trong Cài đặt → Kênh kết nối." };
  }
  // Bot kết nối từ bản cũ chưa nhận lượt bấm nút "Tiếp nhận": đăng ký lại webhook.
  if (telegramChannel) await ensureTelegramWebhook(telegramChannel);
  const c = await createLinkCode();
  return { ok: true, ...c };
}

const GroupPatch = z
  .object({
    enabled: z.boolean(),
    hidePhone: z.boolean(),
    events: z.array(z.enum(NOTIFY_EVENTS as [string, ...string[]])).min(1, "Chọn ít nhất một loại tin"),
    intents: z.array(z.enum(customerIntent.enumValues)),
    channelTypes: z.array(z.enum(channelType.enumValues)),
  })
  .partial();

export async function updateNotifyGroup(id: string, patch: z.infer<typeof GroupPatch>): Promise<ActionResult> {
  await requireAdmin();
  const parsed = GroupPatch.safeParse(patch);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const p = parsed.data;
  const dedupe = <T,>(a?: T[]) => (a ? [...new Set(a)] : undefined);
  const updated = await db
    .update(schema.notifyGroups)
    .set({ ...p, events: dedupe(p.events), intents: dedupe(p.intents), channelTypes: dedupe(p.channelTypes) })
    .where(eq(schema.notifyGroups.id, id))
    .returning({ id: schema.notifyGroups.id });
  if (!updated.length) return { ok: false, error: "Không tìm thấy nhóm" };
  return { ok: true };
}

export async function deleteNotifyGroup(id: string): Promise<ActionResult> {
  await requireAdmin();
  await db.delete(schema.notifyGroups).where(eq(schema.notifyGroups.id, id));
  return { ok: true, message: "Đã gỡ nhóm. Bot vẫn ở trong nhóm, có thể xoá bot khỏi nhóm trong Telegram / Zalo." };
}

export async function testNotifyGroup(id: string): Promise<ActionResult> {
  await requireAdmin();
  const r = await sendTestToGroup(id);
  return r.ok ? { ok: true, message: "Đã gửi tin thử vào nhóm" } : { ok: false, error: r.error };
}

// ---------- Liên kết Telegram của từng nhân viên ----------

/** Tạo đường dẫn mở bot Telegram để liên kết tài khoản của người đang đăng nhập. */
export async function createTelegramLink(): Promise<ActionResult & { url?: string; expiresAt?: number }> {
  const user = await requireUser();
  const channel = await db.query.channels.findFirst({ where: eq(schema.channels.type, "telegram") });
  const botUsername = channel ? (readConfig(channel) as TelegramConfig).botUsername : undefined;
  if (!channel || !botUsername) return { ok: false, error: "Hệ thống chưa kết nối bot Telegram. Nhờ quản trị viên kết nối trong Kênh kết nối." };
  await ensureTelegramWebhook(channel);
  const link = await createStaffLink(user.id, botUsername);
  return { ok: true, ...link };
}

export async function unlinkTelegram(): Promise<ActionResult> {
  const user = await requireUser();
  await unlinkStaffTelegram(user.id);
  return { ok: true, message: "Đã huỷ liên kết Telegram" };
}
