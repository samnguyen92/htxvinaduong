import { CATEGORY_LABELS, formatPostDate, mediaUrl, type PostCard } from "./posts";

/** Chuyển bản ghi tin sang dữ liệu hiển thị cho PostCardView. */
export function toCardView(p: PostCard) {
  return {
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    categoryLabel: CATEGORY_LABELS[p.category],
    coverUrl: mediaUrl(p.coverImageId),
    date: formatPostDate(p.publishedAt),
  };
}
