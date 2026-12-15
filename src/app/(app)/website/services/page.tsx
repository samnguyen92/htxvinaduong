import Link from "next/link";
import { asc } from "drizzle-orm";
import { ExternalLink, Plus } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { INTENT_LABELS } from "@/lib/labels";
import { pagePath } from "@/lib/site/i18n";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ServiceRowControls } from "./row-controls";

export const metadata = { title: "Dịch vụ website" };

export default async function ServicesAdminPage() {
  await requireAdmin();
  const rows = await db
    .select()
    .from(schema.siteServices)
    .orderBy(asc(schema.siteServices.sortOrder), asc(schema.siteServices.createdAt));

  return (
    <>
      <PageHeader
        title="Dịch vụ website"
        description={
          <>
            Hiện ở mục{" "}
            <a href="/dich-vu" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
              Dịch vụ và tư vấn
            </a>
            , menu và trang chủ. Bot tự cập nhật kiến thức sau mỗi lần lưu.
          </>
        }
        actions={
          <Button nativeButton={false} render={<Link href="/website/services/new" />}>
            <Plus /> Thêm dịch vụ
          </Button>
        }
      />

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-background px-6 py-14 text-center">
          <p className="font-medium">Chưa có dịch vụ nào</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Thêm dịch vụ để hiện trên website.</p>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-background">
          {rows.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
              <div className="min-w-0 flex-1">
                <Link href={`/website/services/${s.id}`} className="line-clamp-1 font-medium hover:underline">
                  {s.content.vi.title}
                </Link>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  /dich-vu/{s.slug} · Khách: {INTENT_LABELS[s.intent]}
                  {s.content.en ? ` · EN: ${s.content.en.title}` : " · Chưa có bản tiếng Anh"}
                </p>
              </div>
              <Badge variant={s.published ? "default" : "secondary"} className="hidden sm:inline-flex">
                {s.published ? "Đang hiển thị" : "Đang ẩn"}
              </Badge>
              {s.published && (
                <a
                  href={pagePath("vi", "service", s.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Xem trên website"
                  className="hidden text-muted-foreground hover:text-foreground sm:block"
                >
                  <ExternalLink className="size-4" />
                </a>
              )}
              <ServiceRowControls id={s.id} published={s.published} first={i === 0} last={i === rows.length - 1} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
