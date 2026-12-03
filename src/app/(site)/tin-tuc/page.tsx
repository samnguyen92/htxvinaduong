import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Container, PageHero, PostCardView } from "../_components/parts";
import { CATEGORY_LABELS, CATEGORY_SLUGS, categoryFromSlug, listPublishedPosts } from "@/lib/site/posts";
import { toCardView } from "@/lib/site/post-card";
import type { PostCategory } from "@/db/schema";

export const metadata: Metadata = {
  title: "Tin tức",
  description: "Tin hoạt động, thông báo tuyển dụng và chương trình khuyến mãi của HTX Vận tải Vinaduong.",
};

function href(category?: PostCategory, page = 1) {
  const params = new URLSearchParams();
  if (category) params.set("chuyen-muc", CATEGORY_SLUGS[category]);
  if (page > 1) params.set("trang", String(page));
  const qs = params.toString();
  return qs ? `/tin-tuc?${qs}` : "/tin-tuc";
}

export default async function NewsPage(props: PageProps<"/tin-tuc">) {
  const sp = await props.searchParams;
  const category = categoryFromSlug(typeof sp["chuyen-muc"] === "string" ? sp["chuyen-muc"] : undefined);
  const page = Math.max(1, Number(sp.trang) || 1);
  const { items, pageCount } = await listPublishedPosts({ category, page });

  const tabs: { label: string; value?: PostCategory }[] = [
    { label: "Tất cả" },
    ...(Object.keys(CATEGORY_LABELS) as PostCategory[]).map((c) => ({ label: CATEGORY_LABELS[c], value: c })),
  ];

  return (
    <>
      <PageHero
        eyebrow="Tin tức"
        title="Tin tức & thông báo"
        text="Hoạt động của hợp tác xã, thông báo tuyển tài xế và các chương trình ưu đãi mới nhất."
      />
      <section className="py-10 sm:py-14">
        <Container className="space-y-8">
          <nav aria-label="Chuyên mục" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {tabs.map((t) => {
              const active = t.value === category;
              return (
                <Link
                  key={t.label}
                  href={href(t.value)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed px-6 py-16 text-center text-muted-foreground">
              Chưa có tin nào{category ? " trong chuyên mục này" : ""}.
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p) => (
                <PostCardView key={p.id} post={toCardView(p)} />
              ))}
            </div>
          )}

          {pageCount > 1 && (
            <nav aria-label="Phân trang" className="flex items-center justify-center gap-2 pt-2">
              {page > 1 && (
                <Link href={href(category, page - 1)} className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm hover:bg-muted">
                  <ChevronLeft className="size-4" /> Trước
                </Link>
              )}
              <span className="px-3 text-sm text-muted-foreground">
                Trang {Math.min(page, pageCount)} / {pageCount}
              </span>
              {page < pageCount && (
                <Link href={href(category, page + 1)} className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm hover:bg-muted">
                  Sau <ChevronRight className="size-4" />
                </Link>
              )}
            </nav>
          )}
        </Container>
      </section>
    </>
  );
}
