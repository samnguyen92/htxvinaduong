import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { readConfig } from "@/lib/channels/store";
import * as telegram from "@/lib/channels/telegram";
import type { TelegramConfig } from "@/lib/channels/types";
import { syncGroupMessages, TAKE_PREFIX } from "@/lib/notify-groups";

/**
 * Nhân viên liên kết tài khoản Telegram với tài khoản quản trị, để bấm "Tiếp nhận" ngay trong nhóm nhận báo.
 * Liên kết bằng đường dẫn t.me/<bot>?start=lk_<mã>: mã dùng một lần, hết hạn sau 15 phút.
 */

const LINK_KEY_PREFIX = "tg_user_link:";
const LINK_TTL_MS = 15 * 60_000;

type LinkToken = { token: string; expiresAt: number };

/** Tạo đường dẫn liên kết Telegram cho một người dùng (thay mã cũ của người đó). */
export async function createStaffLink(userId: string, botUsername: string) {
  const value: LinkToken = { token: randomBytes(18).toString("base64url"), expiresAt: Date.now() + LINK_TTL_MS };
  const key = `${LINK_KEY_PREFIX}${userId}`;
  await db
    .insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  return { url: `https://t.me/${botUsername}?start=${telegram.STAFF_LINK_PREFIX}${value.token}`, expiresAt: value.expiresAt };
}

/** Người dùng còn mã liên kết chưa dùng (trang cài đặt tự tải lại cho tới khi liên kết xong). */
export async function pendingStaffLink(userId: string) {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, `${LINK_KEY_PREFIX}${userId}`) });
  const v = row?.value as LinkToken | undefined;
  return v && v.expiresAt > Date.now() ? v.expiresAt : null;
}

export async function unlinkStaffTelegram(userId: string) {
  await db
    .update(schema.users)
    .set({ telegramUserId: null, telegramName: null })
    .where(eq(schema.users.id, userId));
}

/** Xử lý `/start lk_<mã>` trong chat riêng với bot. */
export async function handleStaffLinkStart(channel: Channel, start: telegram.StaffLinkStart) {
  const cfg = readConfig(channel) as TelegramConfig;
  const reply = (html: string) =>
    telegram.sendRich(cfg, start.chatId, { html }).catch((e) => {
      console.error("[telegram-staff] Không trả lời được:", e instanceof Error ? e.message : e);
    });

  const [row] = await db
    .select({ key: schema.settings.key, value: schema.settings.value })
    .from(schema.settings)
    .where(and(like(schema.settings.key, `${LINK_KEY_PREFIX}%`), sql`${schema.settings.value}->>'token' = ${start.token}`))
    .limit(1);
  const v = row?.value as LinkToken | undefined;
  if (!row || !v || v.expiresAt < Date.now()) {
    await reply(
      "❌ Đường dẫn liên kết không đúng hoặc đã hết hạn.\nMở trang quản trị → <b>Cài đặt → Thông báo → Liên kết Telegram</b> để lấy đường dẫn mới.",
    );
    return;
  }
  const userId = row.key.slice(LINK_KEY_PREFIX.length);
  await db.delete(schema.settings).where(eq(schema.settings.key, row.key));
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, userId), columns: { id: true, name: true, active: true } });
  if (!user || !user.active) {
    await reply("❌ Tài khoản quản trị này không còn hoạt động.");
    return;
  }
  // Một tài khoản Telegram chỉ gắn với một người dùng: gỡ khỏi tài khoản cũ (nếu có).
  await db.transaction(async (tx) => {
    await tx
      .update(schema.users)
      .set({ telegramUserId: null, telegramName: null })
      .where(eq(schema.users.telegramUserId, start.telegramUserId));
    await tx
      .update(schema.users)
      .set({ telegramUserId: start.telegramUserId, telegramName: start.name || null })
      .where(eq(schema.users.id, user.id));
  });
  await reply(
    `✅ Đã liên kết Telegram với tài khoản <b>${telegram.escapeHtml(user.name)}</b> (Vinaduong CSKH).\n` +
      "Giờ bạn có thể bấm <b>✋ Tiếp nhận</b> ngay dưới tin báo trong nhóm nhân viên. Trả lời khách vẫn làm trong Hộp thư.",
  );
}

type TakeResult =
  | { ok: true }
  | { ok: false; reason: "not_found" | "closed" }
  | { ok: false; reason: "taken"; by: string };

/** Nhân viên tiếp nhận hội thoại (bot dừng). Chỉ nhận được khi chưa có ai nhận và hội thoại chưa đóng. */
export async function takeConversation(conversationId: string, user: { id: string; name: string }, via: string): Promise<TakeResult> {
  const updated = await db
    .update(schema.conversations)
    .set({ status: "human", assignedTo: user.id, handoffAt: null, updatedAt: new Date() })
    .where(
      and(
        eq(schema.conversations.id, conversationId),
        eq(schema.conversations.isTest, false),
        inArray(schema.conversations.status, ["bot", "waiting"]),
      ),
    )
    .returning({ id: schema.conversations.id });
  if (updated.length) {
    await db.insert(schema.messages).values({
      conversationId,
      role: "system",
      content: `${user.name} đã tiếp nhận hội thoại ${via}, bot tạm dừng`,
      createdById: user.id,
    });
    return { ok: true };
  }
  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, conversationId),
    columns: { status: true, assignedTo: true, isTest: true },
  });
  if (!conv || conv.isTest) return { ok: false, reason: "not_found" };
  if (conv.status === "closed") return { ok: false, reason: "closed" };
  const by = conv.assignedTo
    ? await db.query.users.findFirst({ where: eq(schema.users.id, conv.assignedTo), columns: { name: true } })
    : undefined;
  return { ok: false, reason: "taken", by: by?.name ?? "Một nhân viên khác" };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Xử lý lượt bấm nút dưới tin bot gửi (hiện chỉ có nút "Tiếp nhận"). */
export async function handleCallback(channel: Channel, q: telegram.CallbackQuery) {
  const cfg = readConfig(channel) as TelegramConfig;
  const answer = (text: string, alert = false) => telegram.answerCallback(cfg, q.id, text, alert);

  if (!q.data.startsWith(TAKE_PREFIX)) return answer("Nút này không còn dùng được.");
  const conversationId = q.data.slice(TAKE_PREFIX.length);
  if (!UUID.test(conversationId)) return answer("Nút này không còn dùng được.");

  const user = await db.query.users.findFirst({
    where: and(eq(schema.users.telegramUserId, q.telegramUserId), eq(schema.users.active, true)),
    columns: { id: true, name: true },
  });
  if (!user) {
    return answer(
      "Tài khoản Telegram này chưa liên kết với Vinaduong CSKH. Mở trang quản trị → Cài đặt → Thông báo → Liên kết Telegram, rồi bấm lại.",
      true,
    );
  }

  const r = await takeConversation(conversationId, user, "qua Telegram");
  if (r.ok) {
    await answer("Bạn đã tiếp nhận khách. Bot tạm dừng, trả lời khách trong Hộp thư.", true);
  } else if (r.reason === "taken") {
    await answer(r.by === user.name ? "Bạn đang xử lý khách này rồi." : `${r.by} đã tiếp nhận khách này trước.`, true);
  } else if (r.reason === "closed") {
    await answer("Hội thoại này đã đóng.", true);
  } else {
    await answer("Không tìm thấy hội thoại.", true);
  }
  // Cập nhật mọi tin báo của hội thoại này trong các nhóm (gỡ nút, ghi ai đã nhận).
  await syncGroupMessages(conversationId, user.name);
}
