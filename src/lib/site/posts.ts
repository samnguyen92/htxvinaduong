import "server-only";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { PostCategory } from "@/db/schema";
import type { Lang } from "@/lib/lang";

export const CATEGORY_LABELS: Record<PostCategory, string> = {
  news: "Tin hợp tác xã",
  recruitment: "Tuyển dụng",
  promotion: "Khuyến mãi",
};

const CATEGORY_LABELS_EN: Record<PostCategory, string> = {
  news: "Cooperative news",
  recruitment: "Jobs",
  promotion: "Promotions",
};

export function categoryLabel(category: PostCategory, lang: Lang = "vi") {
  return (lang === "en" ? CATEGORY_LABELS_EN : CATEGORY_LABELS)[category];
}

/** Đường dẫn chuyên mục trên website (?chuyen-muc=...). */
export const CATEGORY_SLUGS: Record<PostCategory, string> = {
  news: "tin-hop-tac-xa",
  recruitment: "tuyen-dung",
  promotion: "khuyen-mai",
};

export function categoryFromSlug(slug: string | undefined): PostCategory | undefined {
  return (Object.keys(CATEGORY_SLUGS) as PostCategory[]).find((c) => CATEGORY_SLUGS[c] === slug);
}

export function mediaUrl(id: string | null | undefined) {
  return id ? `/media/${id}` : null;
}

export const PAGE_SIZE = 9;

const cardColumns = {
  id: schema.posts.id,
  slug: schema.posts.slug,
  title: schema.posts.title,
  excerpt: schema.posts.excerpt,
  category: schema.posts.category,
  coverImageId: schema.posts.coverImageId,
  publishedAt: schema.posts.publishedAt,
};

export type PostCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category: PostCategory;
  coverImageId: string | null;
  publishedAt: Date | null;
};

const isPublished = eq(schema.posts.status, "published");

export async function listPublishedPosts(opts: { category?: PostCategory; page?: number }) {
  const page = Math.max(1, opts.page ?? 1);
  const where = opts.category ? and(isPublished, eq(schema.posts.category, opts.category)) : isPublished;
  const [items, [{ count }]] = await Promise.all([
    db
      .select(cardColumns)
      .from(schema.posts)
      .where(where)
      .orderBy(desc(schema.posts.publishedAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.posts).where(where),
  ]);
  return { items: items as PostCard[], total: count, page, pageCount: Math.max(1, Math.ceil(count / PAGE_SIZE)) };
}

export async function latestPosts(limit = 3): Promise<PostCard[]> {
  return db
    .select(cardColumns)
    .from(schema.posts)
    .where(isPublished)
    .orderBy(desc(schema.posts.publishedAt))
    .limit(limit);
}

export async function getPublishedPost(slug: string) {
  const [row] = await db
    .select({ ...cardColumns, content: schema.posts.content, updatedAt: schema.posts.updatedAt })
    .from(schema.posts)
    .where(and(isPublished, eq(schema.posts.slug, slug)))
    .limit(1);
  return row;
}

export async function relatedPosts(post: { id: string; category: PostCategory }, limit = 3): Promise<PostCard[]> {
  return db
    .select(cardColumns)
    .from(schema.posts)
    .where(and(isPublished, eq(schema.posts.category, post.category), ne(schema.posts.id, post.id)))
    .orderBy(desc(schema.posts.publishedAt))
    .limit(limit);
}

const dateFormats: Record<Lang, Intl.DateTimeFormat> = {
  vi: new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }),
  en: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }),
};

export function formatPostDate(d: Date | string | null, lang: Lang = "vi") {
  return d ? dateFormats[lang].format(new Date(d)) : "";
}
