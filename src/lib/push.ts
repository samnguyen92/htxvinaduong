import "server-only";
import webpush, { WebPushError, type PushSubscription } from "web-push";
import { and, desc, eq, exists, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { decrypt, encrypt } from "@/lib/crypto";
import { appUrl } from "@/lib/channels/store";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import { notifyGroupsForConversation } from "@/lib/notify-groups";

/**
 * Thông báo đẩy (Web Push) cho nhân viên khi bot chuyển khách.
 *
 * Khoá VAPID tự sinh ở lần dùng đầu tiên và lưu trong bảng settings (khoá riêng được mã hoá),
 * nên không cần cấu hình thêm biến môi trường. Có thể đặt VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
 * nếu muốn tự quản lý khoá. Đổi khoá sẽ làm mọi thiết bị phải bật thông báo lại.
 */

const VAPID_KEY = "web_push_vapid";
/** Không báo lại cùng một hội thoại trong khoảng này khi khách nhắn liên tục. */
const MESSAGE_THROTTLE_MS = 3 * 60_000;
/** Chưa nhân viên nào tiếp nhận sau khoảng này thì nhắc lại một lần. */
export const REMIND_AFTER_MS = 5 * 60_000;

type Vapid = { publicKey: string; privateKey: string };
let cached: Vapid | null = null;

async function vapid(): Promise<Vapid> {
  if (cached) return cached;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    cached = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
    return cached;
  }
  const read = async () => {
    const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, VAPID_KEY) });
    const v = row?.value as { publicKey?: string; privateKey?: string } | undefined;
    return v?.publicKey && v.privateKey ? { publicKey: v.publicKey, privateKey: decrypt(v.privateKey) } : null;
  };
  let keys = await read();
  if (!keys) {
    const k = webpush.generateVAPIDKeys();
    // Hai request cùng sinh khoá thì chỉ bản ghi đầu tiên được giữ.
    await db
      .insert(schema.settings)
      .values({ key: VAPID_KEY, value: { publicKey: k.publicKey, privateKey: encrypt(k.privateKey) } })
      .onConflictDoNothing();
    keys = await read();
  }
  if (!keys) throw new Error("Không tạo được khoá thông báo đẩy");
  cached = keys;
  return keys;
}

export async function vapidPublicKey() {
  return (await vapid()).publicKey;
}

function subject() {
  if (process.env.VAPID_SUBJECT) return process.env.VAPID_SUBJECT;
  const url = appUrl();
  // Apple chỉ nhận https:// hoặc mailto:; khi chạy trên máy (http) dùng địa chỉ giả.
  return url.startsWith("https://") ? url : "mailto:admin@example.com";
}

export type PushPayload = {
  title: string;
  body: string;
  /** Đường dẫn mở khi bấm vào thông báo. */
  url: string;
  /** Thông báo cùng tag thay thế nhau thay vì chồng lên. */
  tag?: string;
};

/** Gửi tới mọi thiết bị của các người dùng (mặc định: mọi tài khoản đang hoạt động). */
export async function sendPush(payload: PushPayload, userIds?: string[]) {
  const subs = await db
    .select({ s: schema.pushSubscriptions })
    .from(schema.pushSubscriptions)
    .innerJoin(schema.users, eq(schema.users.id, schema.pushSubscriptions.userId))
    .where(
      and(
        eq(schema.users.active, true),
        userIds ? inArray(schema.pushSubscriptions.userId, userIds.length ? userIds : [""]) : undefined,
      ),
    );
  if (!subs.length) return { sent: 0, failed: 0 };

  const keys = await vapid();
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  await Promise.all(
    subs.map(async ({ s }) => {
      const sub: PushSubscription = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
      try {
        await webpush.sendNotification(sub, body, {
          vapidDetails: { subject: subject(), publicKey: keys.publicKey, privateKey: keys.privateKey },
          TTL: 3600,
          urgency: "high",
          topic: payload.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined,
        });
        sent++;
        await db
          .update(schema.pushSubscriptions)
          .set({ lastSuccessAt: new Date() })
          .where(eq(schema.pushSubscriptions.id, s.id));
      } catch (e) {
        failed++;
        // 404/410: thiết bị đã gỡ quyền hoặc hết hạn, xoá để không gửi nữa.
        if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) {
          await db.delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.id, s.id));
        } else {
          console.error("[push] Gửi thông báo thất bại:", e instanceof Error ? e.message : e);
        }
      }
    }),
  );
  return { sent, failed };
}

type NotifyKind = "handoff" | "message" | "reminder";

const TITLES: Record<NotifyKind, string> = {
  handoff: "Khách cần nhân viên",
  message: "Khách nhắn thêm",
  reminder: "Khách vẫn đang chờ",
};

function short(text: string, max = 120) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/**
 * Báo cho nhân viên về một hội thoại đang chờ người xử lý: thông báo đẩy trên thiết bị
 * và tin vào các nhóm nhận báo (Telegram) có bộ lọc khớp.
 * `waitFor`: lần phân tích hội thoại đang chạy, để nhóm lọc theo nhóm khách nhận đúng tin.
 * Không bao giờ ném lỗi: thông báo hỏng không được làm hỏng luồng trả lời khách.
 */
export async function notifyConversation(
  conversationId: string,
  kind: NotifyKind,
  reason?: string,
  waitFor?: Promise<unknown>,
) {
  try {
    const [row] = await db
      .select({ conv: schema.conversations, contactName: schema.contacts.name, channelType: schema.channels.type })
      .from(schema.conversations)
      .leftJoin(schema.contacts, eq(schema.contacts.id, schema.conversations.contactId))
      .leftJoin(schema.channels, eq(schema.channels.id, schema.conversations.channelId))
      .where(eq(schema.conversations.id, conversationId));
    const conv = row?.conv;
    if (!conv || conv.isTest) return;
    if (
      kind === "message" &&
      conv.notifiedAt &&
      Date.now() - conv.notifiedAt.getTime() < MESSAGE_THROTTLE_MS
    ) {
      return;
    }

    const last = await db.query.messages.findFirst({
      where: and(eq(schema.messages.conversationId, conversationId), eq(schema.messages.role, "user")),
      orderBy: desc(schema.messages.createdAt),
      columns: { content: true },
    });
    const who = row.contactName || "Khách";
    const via = row.channelType ? CHANNEL_LABELS[row.channelType] : "Kênh không rõ";
    const lines = [`${who}: ${short(last?.content || "(không có nội dung)")}`];
    if (kind === "handoff" && reason) lines.push(`Lý do: ${reason}`);
    if (kind === "reminder") lines.push("Chưa có nhân viên nào tiếp nhận.");

    await db.update(schema.conversations).set({ notifiedAt: new Date() }).where(eq(schema.conversations.id, conversationId));
    // Đã giao cho ai thì chỉ báo người đó (trừ khi nhắc lại: báo cả nhóm).
    const to = conv.assignedTo && kind !== "reminder" ? [conv.assignedTo] : undefined;
    await sendPush(
      { title: `${TITLES[kind]} · ${via}`, body: lines.join("\n"), url: `/inbox?c=${conversationId}`, tag: `conv-${conversationId}` },
      to,
    ).catch((e) => console.error("[push] Lỗi khi gửi thông báo đẩy:", e));
    await notifyGroupsForConversation(conversationId, kind, reason, waitFor);
  } catch (e) {
    console.error("[push] Lỗi khi báo nhân viên:", e);
  }
}

/** Nhắc lại các hội thoại chờ nhân viên quá 5 phút mà chưa ai tiếp nhận. Gọi từ cron. */
export async function sendHandoffReminders() {
  const c = schema.conversations;
  const m = schema.messages;
  const due = await db
    .select({ id: c.id })
    .from(c)
    .where(
      and(
        eq(c.status, "waiting"),
        eq(c.isTest, false),
        lt(c.handoffAt, new Date(Date.now() - REMIND_AFTER_MS)),
        // Chỉ nhắc trong ngày: hội thoại bị bỏ quên lâu thì không báo dồn.
        gt(c.handoffAt, new Date(Date.now() - 24 * 3600_000)),
        isNull(c.remindedAt),
        sql`not ${exists(
          db
            .select({ one: sql`1` })
            .from(m)
            .where(and(eq(m.conversationId, c.id), eq(m.role, "staff"), gt(m.createdAt, c.handoffAt))),
        )}`,
      ),
    )
    .limit(20);
  let reminded = 0;
  for (const { id } of due) {
    // Cron và nhiều trang quản trị có thể gọi cùng lúc: chỉ lượt đánh dấu được mới gửi, tránh nhắc trùng.
    const claimed = await db
      .update(c)
      .set({ remindedAt: new Date() })
      .where(and(eq(c.id, id), eq(c.status, "waiting"), isNull(c.remindedAt)))
      .returning({ id: c.id });
    if (!claimed.length) continue;
    await notifyConversation(id, "reminder");
    reminded++;
  }
  return reminded;
}
