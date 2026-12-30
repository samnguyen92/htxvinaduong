import type { MetadataRoute } from "next";
import { PARTNERS_PATH, partnerPath } from "@/lib/partners-shared";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { appUrl } from "@/lib/channels/store";
import { LANGS } from "@/lib/lang";
import { getServices, listProducts } from "@/lib/site/catalog";
import { PRODUCTS_PATH } from "@/lib/site/catalog-shared";
import { loadDriverPage } from "@/lib/site/driver-page";
import { DRIVER_PAGE_PATH } from "@/lib/site/driver-page-shared";
import { alternates, serviceAlternates, type PageKey } from "@/lib/site/i18n";

// Làm mới mỗi giờ; đăng/sửa tin cũng làm mới ngay (revalidatePath trong actions).
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const abs = (path: string) => `${base}${path === "/" ? "/" : path}`;
  // Mỗi trang có bản tiếng Việt và tiếng Anh; khai báo cặp ngôn ngữ để Google hiện đúng bản.
  const entry = (
    page: PageKey,
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
    priority: number,
    slug?: string,
  ): MetadataRoute.Sitemap =>
    LANGS.map((lang) => {
      const a = alternates(lang, page, slug);
      return {
        url: abs(a.canonical),
        changeFrequency,
        priority: lang === "vi" ? priority : Math.round(priority * 8) / 10,
        alternates: { languages: { vi: abs(a.languages.vi), en: abs(a.languages.en) } },
      };
    });
  const pages: MetadataRoute.Sitemap = [
    ...entry("home", "weekly", 1),
    ...entry("services", "monthly", 0.9),
    ...(await getServices("vi")).flatMap((s): MetadataRoute.Sitemap => {
      const a = serviceAlternates("vi", s.slugs);
      const languages = { vi: abs(a.languages.vi), ...(a.languages.en ? { en: abs(a.languages.en) } : {}) };
      return [
        { url: languages.vi, changeFrequency: "monthly", priority: 0.9, alternates: { languages } },
        ...(languages.en ? [{ url: languages.en, changeFrequency: "monthly" as const, priority: 0.7, alternates: { languages } }] : []),
      ];
    }),
    ...((await loadDriverPage()).enabled ? [{ url: abs(DRIVER_PAGE_PATH), changeFrequency: "monthly" as const, priority: 0.9 }] : []),
    { url: abs(PRODUCTS_PATH), changeFrequency: "weekly", priority: 0.8 },
    ...(await listProducts()).map((p) => ({ url: abs(p.href), changeFrequency: "monthly" as const, priority: 0.6 })),
    ...(await partnerEntries()),
    ...entry("news", "daily", 0.7),
    ...entry("about", "yearly", 0.6),
    ...entry("contact", "yearly", 0.6),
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

async function partnerEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const rows = await db.select({ slug: schema.partners.slug }).from(schema.partners).where(eq(schema.partners.status, "active"));
    if (!rows.length) return [];
    const base = appUrl();
    return [
      { url: `${base}${PARTNERS_PATH}`, changeFrequency: "weekly", priority: 0.6 },
      ...rows.map((r) => ({ url: `${base}${partnerPath(r.slug)}`, changeFrequency: "weekly" as const, priority: 0.5 })),
    ];
  } catch (err) {
    console.error("[sitemap] Không đọc được đối tác:", err);
    return [];
  }
}
