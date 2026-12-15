"use server";

import { and, asc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { afterCatalogChange } from "@/lib/site/catalog-admin";
import { SERVICE_ICONS, SERVICE_INTENTS } from "@/lib/site/catalog-shared";
import { slugify } from "@/lib/site/slug";

export type ActionResult<T = object> = ({ ok: true; message?: string } & T) | { ok: false; error: string };

const line = (max: number) => z.string().trim().max(max);
const list = (max: number) =>
  z
    .array(line(max))
    .max(20)
    .transform((a) => a.filter(Boolean));

const Content = z.object({
  title: line(120),
  audience: line(80),
  summary: line(400),
  intro: line(2000),
  benefits: list(300),
  requirements: list(300),
  steps: z
    .array(z.object({ title: line(120), text: line(500) }))
    .max(12)
    .transform((a) => a.filter((s) => s.title || s.text)),
  faqs: z
    .array(z.object({ q: line(300), a: line(2000) }))
    .max(20)
    .transform((a) => a.filter((f) => f.q || f.a)),
});

const ServiceSchema = z.object({
  id: z.uuid().optional(),
  slug: z.string().trim().max(100),
  slugEn: z.string().trim().max(100),
  intent: z.enum(SERVICE_INTENTS),
  icon: z.enum(Object.keys(SERVICE_ICONS) as [keyof typeof SERVICE_ICONS, ...(keyof typeof SERVICE_ICONS)[]]),
  published: z.boolean(),
  vi: Content,
  en: Content,
  /** false: bỏ bản tiếng Anh (dịch vụ không hiện ở website /en). */
  hasEn: z.boolean(),
});

export type ServiceInput = z.input<typeof ServiceSchema>;

function checkContent(c: z.output<typeof Content>, lang: string) {
  if (c.title.length < 3) return `Nhập tên dịch vụ (${lang})`;
  if (c.summary.length < 10) return `Nhập mô tả ngắn (${lang})`;
  if (c.steps.some((s) => !s.title)) return `Mỗi bước cần có tên bước (${lang})`;
  if (c.faqs.some((f) => !f.q || !f.a)) return `Mỗi câu hỏi thường gặp cần có cả câu hỏi và câu trả lời (${lang})`;
  return null;
}

export async function saveService(input: ServiceInput): Promise<ActionResult<{ id: string }>> {
  const user = await requireAdmin();
  const parsed = ServiceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const d = parsed.data;

  const viError = checkContent(d.vi, "tiếng Việt");
  if (viError) return { ok: false, error: viError };
  if (d.hasEn) {
    const enError = checkContent(d.en, "tiếng Anh");
    if (enError) return { ok: false, error: enError };
  }
  const slug = slugify(d.slug || d.vi.title);
  const slugEn = d.hasEn ? slugify(d.slugEn || d.en.title) : null;
  if (!slug) return { ok: false, error: "Đường dẫn không hợp lệ" };
  if (d.hasEn && !slugEn) return { ok: false, error: "Đường dẫn tiếng Anh không hợp lệ" };

  const others = d.id ? ne(schema.siteServices.id, d.id) : undefined;
  const [dupVi] = await db
    .select({ id: schema.siteServices.id })
    .from(schema.siteServices)
    .where(and(eq(schema.siteServices.slug, slug), others))
    .limit(1);
  if (dupVi) return { ok: false, error: `Đường dẫn "${slug}" đã được dịch vụ khác dùng` };
  if (slugEn) {
    const [dupEn] = await db
      .select({ id: schema.siteServices.id })
      .from(schema.siteServices)
      .where(and(eq(schema.siteServices.slugEn, slugEn), others))
      .limit(1);
    if (dupEn) return { ok: false, error: `Đường dẫn tiếng Anh "${slugEn}" đã được dịch vụ khác dùng` };
  }

  const values = {
    slug,
    slugEn,
    intent: d.intent,
    icon: d.icon,
    published: d.published,
    content: { vi: d.vi, en: d.hasEn ? d.en : null },
  };
  let id = d.id;
  if (id) {
    const res = await db.update(schema.siteServices).set(values).where(eq(schema.siteServices.id, id)).returning({ id: schema.siteServices.id });
    if (!res.length) return { ok: false, error: "Dịch vụ không còn tồn tại" };
  } else {
    const [{ max }] = await db
      .select({ max: sql<number>`coalesce(max(${schema.siteServices.sortOrder}), 0)::int` })
      .from(schema.siteServices);
    const [row] = await db
      .insert(schema.siteServices)
      .values({ ...values, sortOrder: max + 10 })
      .returning({ id: schema.siteServices.id });
    id = row!.id;
  }
  afterCatalogChange(user.id);
  return { ok: true, id, message: d.published ? "Đã lưu, website đã cập nhật" : "Đã lưu (đang ẩn khỏi website)" };
}

export async function setServicePublished(id: string, published: boolean): Promise<ActionResult> {
  const user = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Mã không hợp lệ" };
  await db.update(schema.siteServices).set({ published }).where(eq(schema.siteServices.id, id));
  afterCatalogChange(user.id);
  return { ok: true, message: published ? "Đã hiện dịch vụ trên website" : "Đã ẩn dịch vụ khỏi website" };
}

/** Đổi chỗ dịch vụ với dịch vụ liền trên / liền dưới. */
export async function moveService(id: string, direction: "up" | "down"): Promise<ActionResult> {
  const user = await requireAdmin();
  const rows = await db
    .select({ id: schema.siteServices.id })
    .from(schema.siteServices)
    .orderBy(asc(schema.siteServices.sortOrder), asc(schema.siteServices.createdAt));
  const i = rows.findIndex((r) => r.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return { ok: true };
  [rows[i], rows[j]] = [rows[j]!, rows[i]!];
  await db.transaction(async (tx) => {
    for (const [k, r] of rows.entries()) {
      await tx.update(schema.siteServices).set({ sortOrder: (k + 1) * 10 }).where(eq(schema.siteServices.id, r.id));
    }
  });
  afterCatalogChange(user.id);
  return { ok: true };
}

export async function deleteService(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Mã không hợp lệ" };
  await db.delete(schema.siteServices).where(eq(schema.siteServices.id, id));
  afterCatalogChange(user.id);
  return { ok: true, message: "Đã xoá dịch vụ" };
}
