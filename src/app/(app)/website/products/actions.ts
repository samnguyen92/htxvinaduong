"use server";

import { and, asc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { afterCatalogChange } from "@/lib/site/catalog-admin";
import { slugify } from "@/lib/site/slug";

export type ActionResult<T = object> = ({ ok: true; message?: string } & T) | { ok: false; error: string };

/** "320.000", "320,000 đ", "320000" → 320000; trống → null. */
const Price = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (!v) return null;
    const digits = v.replace(/[.,\s₫đĐvndVND]/g, "");
    if (!/^\d{1,10}$/.test(digits) || Number(digits) > 2_000_000_000) {
      ctx.addIssue({ code: "custom", message: "Giá không hợp lệ (chỉ nhập số, ví dụ 320000)" });
      return z.NEVER;
    }
    return Number(digits);
  });

const ProductSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(3, "Tên sản phẩm quá ngắn").max(200, "Tên sản phẩm quá dài"),
  slug: z.string().trim().max(120),
  categoryId: z.uuid().nullable(),
  price: Price,
  oldPrice: Price,
  summary: z.string().trim().max(400, "Mô tả ngắn tối đa 400 ký tự"),
  description: z.string().max(50_000),
  imageId: z.uuid().nullable(),
  published: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(100_000),
});

export type ProductInput = z.input<typeof ProductSchema>;

export async function saveProduct(input: ProductInput): Promise<ActionResult<{ id: string; slug: string }>> {
  const user = await requireUser();
  const parsed = ProductSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { id, ...d } = parsed.data;

  const slug = slugify(d.slug || d.name);
  if (!slug) return { ok: false, error: "Đường dẫn không hợp lệ" };
  const [dup] = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(id ? and(eq(schema.products.slug, slug), ne(schema.products.id, id)) : eq(schema.products.slug, slug))
    .limit(1);
  if (dup) return { ok: false, error: `Đường dẫn "${slug}" đã được sản phẩm khác dùng` };

  const values = { ...d, slug, summary: d.summary || null, oldPrice: d.price == null ? null : d.oldPrice };
  let productId = id;
  if (id) {
    const res = await db.update(schema.products).set(values).where(eq(schema.products.id, id)).returning({ id: schema.products.id });
    if (!res.length) return { ok: false, error: "Sản phẩm không còn tồn tại" };
  } else {
    const [row] = await db.insert(schema.products).values(values).returning({ id: schema.products.id });
    productId = row!.id;
  }
  afterCatalogChange(user.id);
  return { ok: true, id: productId!, slug, message: d.published ? "Đã lưu, website đã cập nhật" : "Đã lưu (đang ẩn khỏi website)" };
}

export async function setProductPublished(id: string, published: boolean): Promise<ActionResult> {
  const user = await requireUser();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Mã không hợp lệ" };
  await db.update(schema.products).set({ published }).where(eq(schema.products.id, id));
  afterCatalogChange(user.id);
  return { ok: true, message: published ? "Đã hiện sản phẩm trên website" : "Đã ẩn sản phẩm khỏi website" };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Mã không hợp lệ" };
  await db.delete(schema.products).where(eq(schema.products.id, id));
  afterCatalogChange(user.id);
  return { ok: true, message: "Đã xoá sản phẩm" };
}

// ---------- Danh mục ----------

const CategorySchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Tên danh mục quá ngắn").max(80, "Tên danh mục quá dài"),
  slug: z.string().trim().max(80),
  description: z.string().trim().max(300, "Mô tả tối đa 300 ký tự"),
});

export type CategoryInput = z.input<typeof CategorySchema>;

export async function saveCategory(input: CategoryInput): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = CategorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { id, ...d } = parsed.data;
  const slug = slugify(d.slug || d.name);
  if (!slug) return { ok: false, error: "Đường dẫn không hợp lệ" };
  const [dup] = await db
    .select({ id: schema.productCategories.id })
    .from(schema.productCategories)
    .where(id ? and(eq(schema.productCategories.slug, slug), ne(schema.productCategories.id, id)) : eq(schema.productCategories.slug, slug))
    .limit(1);
  if (dup) return { ok: false, error: `Đường dẫn "${slug}" đã được danh mục khác dùng` };

  const values = { name: d.name, slug, description: d.description || null };
  let categoryId = id;
  if (id) {
    const res = await db
      .update(schema.productCategories)
      .set(values)
      .where(eq(schema.productCategories.id, id))
      .returning({ id: schema.productCategories.id });
    if (!res.length) return { ok: false, error: "Danh mục không còn tồn tại" };
  } else {
    const [{ max }] = await db
      .select({ max: sql<number>`coalesce(max(${schema.productCategories.sortOrder}), 0)::int` })
      .from(schema.productCategories);
    const [row] = await db
      .insert(schema.productCategories)
      .values({ ...values, sortOrder: max + 10 })
      .returning({ id: schema.productCategories.id });
    categoryId = row!.id;
  }
  afterCatalogChange(user.id);
  return { ok: true, id: categoryId!, message: id ? "Đã lưu danh mục" : "Đã thêm danh mục" };
}

export async function moveCategory(id: string, direction: "up" | "down"): Promise<ActionResult> {
  const user = await requireUser();
  const rows = await db
    .select({ id: schema.productCategories.id })
    .from(schema.productCategories)
    .orderBy(asc(schema.productCategories.sortOrder), asc(schema.productCategories.name));
  const i = rows.findIndex((r) => r.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return { ok: true };
  [rows[i], rows[j]] = [rows[j]!, rows[i]!];
  await db.transaction(async (tx) => {
    for (const [k, r] of rows.entries()) {
      await tx.update(schema.productCategories).set({ sortOrder: (k + 1) * 10 }).where(eq(schema.productCategories.id, r.id));
    }
  });
  afterCatalogChange(user.id);
  return { ok: true };
}

/** Xoá danh mục; sản phẩm trong danh mục vẫn giữ, chuyển sang "Chưa phân loại". */
export async function deleteCategory(id: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Mã không hợp lệ" };
  await db.delete(schema.productCategories).where(eq(schema.productCategories.id, id));
  afterCatalogChange(user.id);
  return { ok: true, message: "Đã xoá danh mục" };
}
