import "server-only";
import { cache } from "react";
import { and, asc, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Lang } from "@/lib/lang";
import {
  isServiceIcon,
  productCategoryPath,
  productPath,
  SERVICE_INTENTS,
  type Service,
  type ServiceIntent,
  type ServiceSlugPair,
} from "./catalog-shared";
import { pagePath } from "./i18n";

/**
 * Dịch vụ và sản phẩm của website, đọc từ CSDL (admin sửa trong Website → Dịch vụ / Sản phẩm).
 * Lỗi CSDL không làm hỏng trang: trả về danh sách rỗng và ghi log.
 */

async function safe<T>(label: string, fallback: T, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[catalog] Không tải được ${label}:`, err);
    return fallback;
  }
}

// ---------- Dịch vụ ----------

type ServiceRow = typeof schema.siteServices.$inferSelect;

function localize(row: ServiceRow, lang: Lang): Service | null {
  const content = row.content[lang];
  const slug = lang === "vi" ? row.slug : row.slugEn;
  if (!content || !slug) return null;
  const intent = (SERVICE_INTENTS as readonly string[]).includes(row.intent) ? (row.intent as ServiceIntent) : "other";
  return {
    ...content,
    id: row.slug,
    slug,
    href: pagePath(lang, "service", slug),
    slugs: { vi: row.slug, en: row.content.en && row.slugEn ? row.slugEn : null },
    intent,
    icon: isServiceIcon(row.icon) ? row.icon : "briefcase",
  };
}

/** Các dịch vụ đang hiển thị (đã sắp xếp). Dùng chung trong một lần render. */
const publishedServiceRows = cache(() =>
  safe("dịch vụ", [] as ServiceRow[], () =>
    db
      .select()
      .from(schema.siteServices)
      .where(eq(schema.siteServices.published, true))
      .orderBy(asc(schema.siteServices.sortOrder), asc(schema.siteServices.createdAt)),
  ),
);

export async function getServices(lang: Lang): Promise<Service[]> {
  const rows = await publishedServiceRows();
  return rows.map((r) => localize(r, lang)).filter((s): s is Service => s !== null);
}

/** Tìm dịch vụ theo đường dẫn của ngôn ngữ đang xem. */
export async function getServiceBySlug(lang: Lang, slug: string) {
  return (await getServices(lang)).find((s) => s.slug === slug);
}

/** Tìm dịch vụ đang hiển thị theo mã (đường dẫn tiếng Việt), bản tiếng Việt. */
export async function getServiceById(id: string) {
  return (await getServices("vi")).find((s) => s.id === id);
}

/** Cặp đường dẫn vi / en của mọi dịch vụ đang hiển thị (nút đổi ngôn ngữ). */
export async function getServiceSlugPairs(): Promise<ServiceSlugPair[]> {
  const rows = await publishedServiceRows();
  return rows.map((r) => ({ vi: r.slug, en: r.content.en && r.slugEn ? r.slugEn : null }));
}

// ---------- Sản phẩm ----------

export type CategoryView = { id: string; slug: string; name: string; description: string | null; href: string };

export type ProductCardView = {
  id: string;
  slug: string;
  name: string;
  href: string;
  price: number | null;
  oldPrice: number | null;
  summary: string | null;
  imageUrl: string | null;
  category: { slug: string; name: string } | null;
};

export const getProductCategories = cache(() =>
  safe("danh mục sản phẩm", [] as CategoryView[], async () => {
    const rows = await db
      .select({
        id: schema.productCategories.id,
        slug: schema.productCategories.slug,
        name: schema.productCategories.name,
        description: schema.productCategories.description,
      })
      .from(schema.productCategories)
      .orderBy(asc(schema.productCategories.sortOrder), asc(schema.productCategories.name));
    return rows.map((c) => ({ ...c, href: productCategoryPath(c.slug) }));
  }),
);

const productColumns = {
  id: schema.products.id,
  slug: schema.products.slug,
  name: schema.products.name,
  price: schema.products.price,
  oldPrice: schema.products.oldPrice,
  summary: schema.products.summary,
  imageId: schema.products.imageId,
  categorySlug: schema.productCategories.slug,
  categoryName: schema.productCategories.name,
};

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  price: number | null;
  oldPrice: number | null;
  summary: string | null;
  imageId: string | null;
  categorySlug: string | null;
  categoryName: string | null;
};

function toCard(r: ProductRow): ProductCardView {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    href: productPath(r.slug),
    price: r.price,
    oldPrice: r.oldPrice,
    summary: r.summary,
    imageUrl: r.imageId ? `/media/${r.imageId}` : null,
    category: r.categorySlug && r.categoryName ? { slug: r.categorySlug, name: r.categoryName } : null,
  };
}

const isPublished = eq(schema.products.published, true);

function productQuery() {
  return db
    .select(productColumns)
    .from(schema.products)
    .leftJoin(schema.productCategories, eq(schema.products.categoryId, schema.productCategories.id));
}

const productOrder = [asc(schema.productCategories.sortOrder), asc(schema.products.sortOrder), asc(schema.products.name)];

/** Sản phẩm đang hiển thị, lọc theo danh mục nếu có. */
export async function listProducts(categoryId?: string, limit = 500): Promise<ProductCardView[]> {
  return safe("sản phẩm", [], async () => {
    const rows = await productQuery()
      .where(categoryId ? and(isPublished, eq(schema.products.categoryId, categoryId)) : isPublished)
      .orderBy(...productOrder)
      .limit(limit);
    return rows.map(toCard);
  });
}

export async function getPublishedProduct(slug: string) {
  const [row] = await db
    .select({
      ...productColumns,
      description: schema.products.description,
      categoryId: schema.products.categoryId,
      updatedAt: schema.products.updatedAt,
    })
    .from(schema.products)
    .leftJoin(schema.productCategories, eq(schema.products.categoryId, schema.productCategories.id))
    .where(and(isPublished, eq(schema.products.slug, slug)))
    .limit(1);
  if (!row) return undefined;
  return { ...toCard(row), description: row.description, categoryId: row.categoryId, updatedAt: row.updatedAt };
}

export async function relatedProducts(p: { id: string; categoryId: string | null }, limit = 4) {
  return safe("sản phẩm liên quan", [] as ProductCardView[], async () => {
    const rows = await productQuery()
      .where(
        and(
          isPublished,
          ne(schema.products.id, p.id),
          p.categoryId ? eq(schema.products.categoryId, p.categoryId) : undefined,
        ),
      )
      .orderBy(...productOrder)
      .limit(limit);
    return rows.map(toCard);
  });
}
