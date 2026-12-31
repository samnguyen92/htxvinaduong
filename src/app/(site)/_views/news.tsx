import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import { cn } from "cn";
import { Container, PageHero, PostCardView } from "../_components/parts";
import { t } from "../_components/dict";
import type { PostCategory } from "@/db/schema";
import type { Lang } from "@/lib/lang";
import { alternates, pagePath } from "@/lib/site/i18n";
import { CATEGORY_LABELS, CATEGORY_SLUGS, categoryFromSlug, categoryLabel, listPublishedPosts } from "@/lib/site/posts";
import { toCardView } from "@/lib/site/post-card";

export function newsMetadata(lang: Lang): Metadata {
  const d = t(lang);
  return { title: d.newsTitle, description: d.newsDescription, alternates: alternates(lang, "news") };
}

/** Tham số trên đường dẫn danh sách tin, theo ngôn ngữ. */
const PARAMS: Record<Lang, { category: string; page: string }> = {
  vi: { category: "chuyen-muc", page: "trang" },
  en: { category: "category", page: "page" },
};

function href(lang: Lang, category?: PostCategory, page = 1) {
  const p = PARAMS[lang];
  const params = new URLSearchParams();
  if (category) params.set(p.category, CATEGORY_SLUGS[category]);
  if (page > 1) params.set(p.page, String(page));
  const qs = params.toString();
  return qs ? `${pagePath(lang, "news")}?${qs}` : pagePath(lang, "news");
}

export async function NewsView({ lang, searchParams }: { lang: Lang; searchParams: Record<string, string | string[] | undefined> }) {
  const d = t(lang);
  const p = PARAMS[lang];
  const rawCategory = searchParams[p.category];
  const category = categoryFromSlug(typeof rawCategory === "string" ? rawCategory : undefined);
  const page = Math.max(1, Number(searchParams[p.page]) || 1);
  const { items, pageCount } = await listPublishedPosts({ category, page });

  const tabs: { label: string; value?: PostCategory }[] = [
    { label: d.all },
    ...(Object.keys(CATEGORY_LABELS) as PostCategory[]).map((c) => ({ label: categoryLabel(c, lang), value: c })),
  ];

  return (
    <>
      <PageHero eyebrow={d.newsTitle} title={d.newsHeroTitle} text={d.newsHeroText} photo="news-hero" />
      <section className="py-10 sm:py-14">
        <Container className="space-y-8">
          {d.newsOnlyVi && (
            <p className="flex items-center gap-2 rounded-xl border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
              <Info className="size-4 shrink-0 text-primary" /> {d.newsOnlyVi}
            </p>
          )}
          <nav aria-label={d.categories} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {tabs.map((tab) => {
              const active = tab.value === category;
              return (
                <Link
                  key={tab.label}
                  href={href(lang, tab.value)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed px-6 py-16 text-center text-muted-foreground">
              {d.noPosts(Boolean(category))}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((post) => (
                <PostCardView key={post.id} post={toCardView(post, lang)} />
              ))}
            </div>
          )}

          {pageCount > 1 && (
            <nav aria-label={d.pagination} className="flex items-center justify-center gap-2 pt-2">
              {page > 1 && (
                <Link
                  href={href(lang, category, page - 1)}
                  className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm hover:bg-muted"
                >
                  <ChevronLeft className="size-4" /> {d.prev}
                </Link>
              )}
              <span className="px-3 text-sm text-muted-foreground">{d.pageOf(Math.min(page, pageCount), pageCount)}</span>
              {page < pageCount && (
                <Link
                  href={href(lang, category, page + 1)}
                  className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm hover:bg-muted"
                >
                  {d.next} <ChevronRight className="size-4" />
                </Link>
              )}
            </nav>
          )}
        </Container>
      </section>
    </>
  );
}
