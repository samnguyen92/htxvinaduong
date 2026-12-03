import type { MetadataRoute } from "next";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { appUrl } from "@/lib/channels/store";
import { services } from "@/lib/site/content";

// Làm mới mỗi giờ; đăng/sửa tin cũng làm mới ngay (revalidatePath trong actions).
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/dich-vu`, changeFrequency: "monthly", priority: 0.9 },
    ...services.map((s) => ({ url: `${base}/dich-vu/${s.slug}`, changeFrequency: "monthly" as const, priority: 0.9 })),
    { url: `${base}/tin-tuc`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/gioi-thieu`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${base}/lien-he`, changeFrequency: "yearly", priority: 0.6 },
  ];

  try {
    const posts = await db
      .select({ slug: schema.posts.slug, updatedAt: schema.posts.updatedAt })
      .from(schema.posts)
      .where(eq(schema.posts.status, "published"))
      .orderBy(desc(schema.posts.publishedAt))
      .limit(1000);
    for (const p of posts) {
      pages.push({ url: `${base}/tin-tuc/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "monthly", priority: 0.5 });
    }
  } catch (err) {
    console.error("[sitemap] Không đọc được tin tức:", err);
  }
  return pages;
}
