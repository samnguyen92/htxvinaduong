import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ExternalLink, Plus } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { CATEGORY_LABELS, formatPostDate } from "@/lib/site/posts";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Tin tức website" };

export default async function PostsAdminPage() {
  await requireUser();
  const rows = await db
    .select({
      id: schema.posts.id,
      slug: schema.posts.slug,
      title: schema.posts.title,
      category: schema.posts.category,
      status: schema.posts.status,
      coverImageId: schema.posts.coverImageId,
      publishedAt: schema.posts.publishedAt,
      updatedAt: schema.posts.updatedAt,
      author: schema.users.name,
    })
    .from(schema.posts)
    .leftJoin(schema.users, eq(schema.posts.authorId, schema.users.id))
    .orderBy(desc(schema.posts.updatedAt));

  return (
    <>
      <PageHeader
        title="Tin tức website"
        description={
          <>
            Bài đăng hiện ở mục{" "}
            <a href="/tin-tuc" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
              Tin tức
            </a>{" "}
            và trang chủ website.
          </>
        }
        actions={
          <Button nativeButton={false} render={<Link href="/website/posts/new" />}>
            <Plus /> Viết bài mới
          </Button>
        }
      />

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-background px-6 py-14 text-center">
          <p className="font-medium">Chưa có bài viết nào</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Viết tin hoạt động của hợp tác xã, thông báo tuyển tài xế hoặc chương trình khuyến mãi. Bài chỉ hiện trên website
            sau khi bấm &quot;Đăng lên website&quot;.
          </p>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-background">
          {rows.map((p) => (
            <li key={p.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/40">
              <div className="hidden h-14 w-24 shrink-0 overflow-hidden rounded-md bg-muted sm:block">
                {p.coverImageId && (
                  // eslint-disable-next-line @next/next/no-img-element -- ảnh tải lên từ CSDL
                  <img src={`/media/${p.coverImageId}`} alt="" className="size-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/website/posts/${p.id}`} className="line-clamp-1 font-medium hover:underline">
                  {p.title}
                </Link>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {CATEGORY_LABELS[p.category]} ·{" "}
                  {p.status === "published" ? `Đăng ${formatPostDate(p.publishedAt)}` : `Sửa ${formatPostDate(p.updatedAt)}`}
                  {p.author && ` · ${p.author}`}
                </p>
              </div>
              <Badge variant={p.status === "published" ? "default" : "secondary"}>
                {p.status === "published" ? "Đang hiển thị" : "Nháp"}
              </Badge>
              {p.status === "published" && (
                <a
                  href={`/tin-tuc/${p.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Xem trên website"
                  className="hidden text-muted-foreground hover:text-foreground sm:block"
                >
                  <ExternalLink className="size-4" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
