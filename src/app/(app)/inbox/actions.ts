"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { sendToChannel } from "@/lib/channels/inbound";
import { syncGroupMessages } from "@/lib/notify-groups";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const Id = z.uuid();

async function load(id: string) {
  if (!Id.safeParse(id).success) return null;
  const conv = await db.query.conversations.findFirst({ where: eq(schema.conversations.id, id) });
  if (!conv || conv.isTest) return null;
  return conv;
}

async function note(conversationId: string, content: string, userId: string) {
  await db.insert(schema.messages).values({ conversationId, role: "system", content, createdById: userId });
}

/** Nhân viên trả lời khách: gửi qua kênh, bot tạm dừng trên hội thoại này. */
export async function sendStaffReply(conversationId: string, text: string): Promise<ActionResult> {
  const user = await requireUser();
  const body = text.trim();
  if (!body) return { ok: false, error: "Nhập nội dung tin nhắn" };
  if (body.length > 4000) return { ok: false, error: "Tin nhắn quá dài (tối đa 4000 ký tự)" };
  const conv = await load(conversationId);
  if (!conv || !conv.channelId || !conv.contactId) return { ok: false, error: "Không tìm thấy hội thoại" };
  const [channel, contact] = await Promise.all([
    db.query.channels.findFirst({ where: eq(schema.channels.id, conv.channelId) }),
    db.query.contacts.findFirst({ where: eq(schema.contacts.id, conv.contactId) }),
  ]);
  if (!channel || !contact) return { ok: false, error: "Kênh của hội thoại này đã bị xoá" };

  try {
    await sendToChannel(channel, contact.externalId, body);
  } catch (e) {
    return { ok: false, error: `Không gửi được: ${e instanceof Error ? e.message : String(e)}` };
  }
  await db.insert(schema.messages).values({ conversationId: conv.id, role: "staff", content: body, createdById: user.id });
  if (conv.status !== "human") await note(conv.id, `${user.name} đã tiếp nhận hội thoại, bot tạm dừng`, user.id);
  await db
    .update(schema.conversations)
    .set({
      status: "human",
      assignedTo: conv.assignedTo ?? user.id,
      unreadCount: 0,
      lastMessageAt: sql`now()`,
      updatedAt: new Date(),
    })
    .where(eq(schema.conversations.id, conv.id));
  // Tin báo trong nhóm Telegram: ghi ai đã nhận, gỡ nút Tiếp nhận.
  if (conv.status !== "human") after(() => syncGroupMessages(conv.id, user.name));
  return { ok: true };
}

export async function setConversationStatus(
  conversationId: string,
  status: "bot" | "human" | "closed",
): Promise<ActionResult> {
  const user = await requireUser();
  const conv = await load(conversationId);
  if (!conv) return { ok: false, error: "Không tìm thấy hội thoại" };
  if (conv.status === status) return { ok: true };

  const text = {
    human: `${user.name} đã tiếp nhận hội thoại, bot tạm dừng`,
    bot: conv.status === "waiting" ? `${user.name} để bot tiếp tục xử lý, không cần nhân viên` : `${user.name} đã trả hội thoại cho bot`,
    closed: `${user.name} đã đóng hội thoại`,
  }[status];
  await db
    .update(schema.conversations)
    .set({
      status,
      assignedTo: status === "human" ? user.id : status === "bot" ? null : conv.assignedTo,
      unreadCount: status === "closed" ? 0 : conv.unreadCount,
      // Nhân viên đã tự xử lý: không nhắc lại lần chuyển trước đó nữa.
      handoffAt: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.conversations.id, conv.id));
  await note(conv.id, text, user.id);
  after(() => syncGroupMessages(conv.id, user.name));
  revalidatePath("/inbox");
  return {
    ok: true,
    message: { human: "Bạn đang xử lý hội thoại này", bot: "Bot sẽ tiếp tục trả lời", closed: "Đã đóng hội thoại" }[status],
  };
}

export async function markRead(conversationId: string): Promise<void> {
  await requireUser();
  if (!Id.safeParse(conversationId).success) return;
  await db.update(schema.conversations).set({ unreadCount: 0 }).where(eq(schema.conversations.id, conversationId));
}

const IntentSchema = z.enum(["driver_rent", "owner_join", "company_rent", "other", "unknown"]);

export async function setIntent(conversationId: string, intent: string): Promise<ActionResult> {
  await requireUser();
  const parsed = IntentSchema.safeParse(intent);
  const conv = await load(conversationId);
  if (!conv || !parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.update(schema.conversations).set({ intent: parsed.data }).where(eq(schema.conversations.id, conv.id));
  if (parsed.data !== "unknown") {
    await db
      .update(schema.leads)
      .set({ type: parsed.data })
      .where(eq(schema.leads.conversationId, conv.id));
  }
  return { ok: true, message: "Đã cập nhật nhóm khách" };
}

const ContactSchema = z.object({
  name: z.string().trim().max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => !v || /^[0-9+ .-]{8,20}$/.test(v), "Số điện thoại không hợp lệ"),
});

export async function updateContact(contactId: string, input: { name: string; phone: string }): Promise<ActionResult> {
  await requireUser();
  const parsed = ContactSchema.safeParse(input);
  if (!Id.safeParse(contactId).success || !parsed.success) {
    return { ok: false, error: parsed.success ? "Không tìm thấy khách" : parsed.error.issues[0]!.message };
  }
  await db
    .update(schema.contacts)
    .set({ name: parsed.data.name || null, phone: parsed.data.phone || null })
    .where(eq(schema.contacts.id, contactId));
  return { ok: true, message: "Đã lưu thông tin khách" };
}
