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

/** Dữ liệu cho mục Nhóm Telegram nhận báo (chỉ quản trị viên). */
async function loadGroupSettings() {
  const [channel, groups, link] = await Promise.all([
    db.query.channels.findFirst({ where: eq(schema.channels.type, "telegram") }),
    db.query.notifyGroups.findMany({ orderBy: asc(schema.notifyGroups.createdAt) }),
    getLinkCode(),
  ]);
  const botUsername = channel ? ((readConfig(channel) as TelegramConfig).botUsername ?? null) : null;
  const views: GroupView[] = groups.map((g) => ({
    id: g.id,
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
  return { hasTelegram: !!channel, botUsername, groups: views, link };
}

export const metadata = { title: "Thông báo" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const [publicKey, devices, groupSettings] = await Promise.all([
    vapidPublicKey(),
    db.query.pushSubscriptions.findMany({
      where: eq(schema.pushSubscriptions.userId, user.id),
      orderBy: desc(schema.pushSubscriptions.createdAt),
      columns: { id: true, endpoint: true, device: true, createdAt: true, lastSuccessAt: true },
    }),
    user.role === "admin" ? loadGroupSettings() : null,
  ]);

  return (
    <>
      <PageHeader
        title="Thông báo"
        description="Nhận thông báo trên điện thoại, máy tính hoặc trong nhóm Telegram khi bot chuyển khách cho nhân viên, kể cả khi không mở trang quản trị."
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
      {groupSettings && <NotifyGroups {...groupSettings} />}
    </>
  );
}
