import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { vapidPublicKey } from "@/lib/push";
import { PageHeader } from "@/components/page-header";
import { NotificationSettings } from "./notification-settings";

export const metadata = { title: "Thông báo" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const [publicKey, devices] = await Promise.all([
    vapidPublicKey(),
    db.query.pushSubscriptions.findMany({
      where: eq(schema.pushSubscriptions.userId, user.id),
      orderBy: desc(schema.pushSubscriptions.createdAt),
      columns: { id: true, endpoint: true, device: true, createdAt: true, lastSuccessAt: true },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Thông báo"
        description="Nhận thông báo trên điện thoại hoặc máy tính khi bot chuyển khách cho nhân viên, kể cả khi không mở trang quản trị."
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
    </>
  );
}
