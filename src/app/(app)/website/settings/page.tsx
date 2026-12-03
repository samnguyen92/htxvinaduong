import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { MessageSquare } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { readStoredSiteInfo } from "@/lib/site/info";
import { PageHeader } from "@/components/page-header";
import { SiteInfoForm } from "./site-info-form";

export const metadata = { title: "Thông tin website" };

export default async function SiteSettingsPage() {
  await requireAdmin();
  const [info, [web]] = await Promise.all([
    readStoredSiteInfo(),
    db
      .select({ enabled: schema.channels.enabled })
      .from(schema.channels)
      .innerJoin(schema.bots, eq(schema.channels.botId, schema.bots.id))
      .where(and(eq(schema.channels.type, "web")))
      .orderBy(asc(schema.bots.createdAt))
      .limit(1),
  ]);

  return (
    <>
      <PageHeader
        title="Thông tin chung"
        description={
          <>
            Thông tin liên hệ trên{" "}
            <a href="/" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
              website
            </a>
            . Lưu xong website cập nhật ngay.
          </>
        }
      />
      <div className="grid gap-6">
        <SiteInfoForm info={info} />
        <div className="flex items-start gap-3 rounded-xl border bg-background p-4 text-sm">
          <MessageSquare className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="font-medium">
              Khung chat của bot trên website: {web?.enabled ? "đang bật" : "chưa bật"}
            </p>
            <p className="mt-0.5 text-muted-foreground">
              Website tự hiện nút chat khi kênh &quot;Chat trên website&quot; được lưu và đang bật trong{" "}
              <Link href="/settings/channels" className="font-medium text-foreground underline underline-offset-2">
                Kênh kết nối
              </Link>
              . Khách đăng ký qua form trên website sẽ vào mục{" "}
              <Link href="/leads" className="font-medium text-foreground underline underline-offset-2">
                Khách tiềm năng
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
