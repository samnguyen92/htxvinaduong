import type { Lang } from "@/lib/lang";
import { categoryLabel, formatPostDate, mediaUrl, type PostCard } from "./posts";

/** Chuyển bản ghi tin sang dữ liệu hiển thị cho PostCardView. Tin chỉ có tiếng Việt nên luôn mở bài tiếng Việt. */
export function toCardView(p: PostCard, lang: Lang = "vi") {
  return {
    href: `/tin-tuc/${p.slug}`,
    title: p.title,
    excerpt: p.excerpt,
    categoryLabel: categoryLabel(p.category, lang),
    coverUrl: mediaUrl(p.coverImageId),
    date: formatPostDate(p.publishedAt, lang),
  };
}
