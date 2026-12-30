import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { PARTNERS_PATH } from "@/lib/partners-shared";
import { DRIVER_PAGE_PATH } from "./driver-page-shared";
import { loadDriverPage } from "./driver-page";
import type { Lang } from "@/lib/lang";
import { getProductCategories, getServices } from "./catalog";
import { PRODUCTS_PATH } from "./catalog-shared";
import { NAV } from "./content";
import { pagePath } from "./i18n";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "./posts";

export type MenuLink = { href: string; label: string };
export type MenuItem = MenuLink & { children?: MenuLink[] };

/**
 * Menu chính của website: Dịch vụ, Sản phẩm và Tin tức có menu thả xuống.
 * Sản phẩm và tin tức chỉ có bản tiếng Việt nên website /en không có mục Sản phẩm
 * và mục News không thả xuống.
 */
export async function getSiteMenu(lang: Lang): Promise<MenuItem[]> {
  const [services, categories, partner, driverPage] = await Promise.all([
    getServices(lang),
    lang === "vi" ? getProductCategories() : [],
    lang === "vi"
      ? db.query.partners.findFirst({ where: eq(schema.partners.status, "active"), columns: { id: true } }).catch(() => undefined)
      : undefined,
    lang === "vi" ? loadDriverPage() : undefined,
  ]);
  const items: MenuItem[] = [];
  for (const n of NAV) {
    const label = n.label[lang];
    if (n.page === "products") {
      if (lang !== "vi") continue;
      items.push({ href: PRODUCTS_PATH, label, children: categories.map((c) => ({ href: c.href, label: c.name })) });
      // Mục "Đối tác" chỉ hiện khi đã có đối tác đang hiện.
      if (partner) items.push({ href: PARTNERS_PATH, label: "Đối tác" });
    } else if (n.page === "services") {
      const children = services.map((s) => ({ href: s.href, label: s.title }));
      // Trang "Đăng ký tài xế" đứng đầu menu thả xuống Dịch vụ (không thêm mục ngang để menu không tràn).
      if (driverPage?.enabled) children.unshift({ href: DRIVER_PAGE_PATH, label: "Đăng ký tài xế" });
      items.push({ href: pagePath(lang, "services"), label, children });
    } else if (n.page === "news" && lang === "vi") {
      const cats = Object.entries(CATEGORY_SLUGS) as [keyof typeof CATEGORY_SLUGS, string][];
      items.push({
        href: pagePath(lang, "news"),
        label,
        children: cats.map(([c, slug]) => ({ href: `${pagePath(lang, "news")}?chuyen-muc=${slug}`, label: CATEGORY_LABELS[c] })),
      });
    } else {
      items.push({ href: pagePath(lang, n.page), label });
    }
  }
  return items;
}
