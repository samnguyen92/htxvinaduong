import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { readConfig } from "@/lib/channels/store";
import type { TelegramConfig } from "@/lib/channels/types";
import { getLinkCode } from "@/lib/notify-groups";
import { vapidPublicKey } from "@/lib/push";
import { PageHeader } from "@/components/page-header";
import { NotificationSettings } from "./notification-settings";
import { NotifyGroups, type GroupView } from "./notify-groups";
import { TelegramAccount } from "./telegram-account";
import { pendingStaffLink } from "@/lib/telegram-staff";

/** Liên kết Telegram của người đang đăng nhập (để bấm Tiếp nhận trong nhóm). */
async function loadTelegramAccount(userId: string) {
  const [channel, me, pending] = await Promise.all([
    db.query.channels.findFirst({ where: eq(schema.channels.type, "telegram") }),
    db.query.users.findFirst({
      where: eq(schema.users.id, userId),
      columns: { telegramUserId: true, telegramName: true },
    }),
    pendingStaffLink(userId),
  ]);
  const botUsername = channel ? ((readConfig(channel) as TelegramConfig).botUsername ?? null) : null;
  return {
    botUsername,
    linked: !!me?.telegramUserId,
    telegramName: me?.telegramName ?? null,
    pendingUntil: me?.telegramUserId ? null : pending,
  };
}

/** Dữ liệu cho mục Nhóm Telegram nhận báo (chỉ quản trị viên). */
async function loadGroupSettings() {
  const [channel, zaloBot, groups, link, staff] = await Promise.all([
    db.query.channels.findFirst({ where: eq(schema.channels.type, "telegram") }),
    db.query.channels.findFirst({ where: eq(schema.channels.type, "zalo_bot") }),
    db.query.notifyGroups.findMany({ orderBy: asc(schema.notifyGroups.createdAt) }),
    getLinkCode(),
    db.query.users.findMany({
      where: eq(schema.users.active, true),
      orderBy: asc(schema.users.name),
      columns: { name: true, telegramUserId: true },
    }),
  ]);
  const botUsername = channel ? ((readConfig(channel) as TelegramConfig).botUsername ?? null) : null;
  const views: GroupView[] = groups.map((g) => ({
    id: g.id,
    platform: g.channelId === zaloBot?.id ? "zalo_bot" : "telegram",
    title: g.title,
    threadId: g.threadId,
    enabled: g.enabled,
    hidePhone: g.hidePhone,
    events: g.events,
    intents: g.intents,
    channelTypes: g.channelTypes,
    lastSentAt: g.lastSentAt?.toISOString() ?? null,
    lastError: g.lastError,
  }));
  return {
    hasTelegram: !!channel,
    hasZaloBot: !!zaloBot,
    botUsername,
    groups: views,
    link,
    staff: staff.map((u) => ({ name: u.name, linked: !!u.telegramUserId })),
  };
}

export const metadata = { title: "Thông báo" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const [publicKey, devices, groupSettings, telegramAccount] = await Promise.all([
    vapidPublicKey(),
    db.query.pushSubscriptions.findMany({
      where: eq(schema.pushSubscriptions.userId, user.id),
      orderBy: desc(schema.pushSubscriptions.createdAt),
      columns: { id: true, endpoint: true, device: true, createdAt: true, lastSuccessAt: true },
    }),
    user.role === "admin" ? loadGroupSettings() : null,
    loadTelegramAccount(user.id),
  ]);

  return (
    <>
      <PageHeader
        title="Thông báo"
        description="Nhận thông báo trên điện thoại, máy tính hoặc trong nhóm Telegram / Zalo khi bot chuyển khách cho nhân viên, kể cả khi không mở trang quản trị."
      />
      <NotificationSettings
        publicKey={publicKey}
        devices={devices.map((d) => ({
          id: d.id,
          endpoint: d.endpoint,
          device: d.device,
          createdAt: d.createdAt.toISOString(),
          lastSuccessAt: d.lastSuccessAt?.toISOString() ?? null,
        }))}
      />
      {telegramAccount.botUsername && <TelegramAccount {...telegramAccount} botUsername={telegramAccount.botUsername} />}
      {groupSettings && <NotifyGroups {...groupSettings} />}
    </>
  );
}
