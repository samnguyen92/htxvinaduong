import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { processDocument } from "@/lib/ai/knowledge";
import { getDefaultBot } from "@/lib/bots";
import { appUrl } from "@/lib/channels/store";
import { productPath } from "./catalog-shared";
import { pagePath } from "./i18n";

/** Đánh dấu tài liệu kiến thức được tạo tự động từ dịch vụ và sản phẩm của website. */
export const CATALOG_SOURCE_URL = "catalog:website";
const TITLE = "Dịch vụ và sản phẩm trên website (tự cập nhật)";

/** Văn bản mô tả mọi dịch vụ và sản phẩm đang hiển thị, để bot trả lời đúng theo website. */
export async function buildCatalogText(): Promise<string> {
  const base = appUrl();
  const [services, products] = await Promise.all([
    db
      .select()
      .from(schema.siteServices)
      .where(eq(schema.siteServices.published, true))
      .orderBy(schema.siteServices.sortOrder),
    db
      .select({
        slug: schema.products.slug,
        name: schema.products.name,
        summary: schema.products.summary,
        description: schema.products.description,
        category: schema.productCategories.name,
      })
      .from(schema.products)
      .leftJoin(schema.productCategories, eq(schema.products.categoryId, schema.productCategories.id))
      .where(eq(schema.products.published, true))
      .orderBy(schema.productCategories.sortOrder, schema.products.sortOrder),
  ]);

  const parts: string[] = [
    "Danh sách dịch vụ và sản phẩm Hợp tác xã Vận tải Vinaduong đang giới thiệu trên website. Giá sản phẩm và phí dịch vụ do nhân viên báo khi khách liên hệ, bot không tự báo giá.",
  ];
  for (const s of services) {
    const c = s.content.vi;
    const lines = [`## Dịch vụ: ${c.title}`, `Dành cho: ${c.audience}`, c.summary, c.intro];
    if (c.benefits.length) lines.push(`Quyền lợi: ${c.benefits.join("; ")}.`);
    if (c.requirements.length) lines.push(`Cần chuẩn bị: ${c.requirements.join("; ")}.`);
    if (c.steps.length) lines.push(`Quy trình: ${c.steps.map((st, i) => `${i + 1}. ${st.title}: ${st.text}`).join(" ")}`);
    for (const f of c.faqs) lines.push(`Hỏi: ${f.q}\nĐáp: ${f.a}`);
    lines.push(`Trang dịch vụ: ${base}${pagePath("vi", "service", s.slug)}`);
    parts.push(lines.filter(Boolean).join("\n"));
  }
  for (const p of products) {
    const lines = [
      `## Sản phẩm: ${p.name}`,
      p.category ? `Danh mục: ${p.category}` : "",
      // Website không công bố giá: bot mời khách chat với nhân viên để được báo giá.
      "Giá: nhân viên báo giá khi khách liên hệ (không báo giá tự động). Khách có thể bấm \"Chat với nhân viên về sản phẩm này\" trên trang sản phẩm, gọi hotline hoặc để lại số điện thoại.",
      p.summary ?? "",
      p.description.replace(/!\[[^\]]*\]\([^)]*\)/g, "").trim(),
      `Trang sản phẩm: ${base}${productPath(p.slug)}`,
    ];
    parts.push(lines.filter(Boolean).join("\n"));
  }
  return parts.join("\n\n");
}

/**
 * Tạo / cập nhật tài liệu kiến thức "Dịch vụ và sản phẩm trên website" rồi tạo lại embedding.
 * Gọi sau khi lưu dịch vụ / sản phẩm (trong `after`). Không ném lỗi ra ngoài.
 */
export async function syncCatalogKnowledge(userId?: string) {
  try {
    const bot = await getDefaultBot();
    const content = await buildCatalogText();
    const docId = await db.transaction(async (tx) => {
      // Hai lần lưu cùng lúc không tạo hai tài liệu.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${CATALOG_SOURCE_URL}))`);
      const [existing] = await tx
        .select({ id: schema.knowledgeDocuments.id, content: schema.knowledgeDocuments.content, status: schema.knowledgeDocuments.status })
        .from(schema.knowledgeDocuments)
        .where(and(eq(schema.knowledgeDocuments.botId, bot.id), eq(schema.knowledgeDocuments.sourceUrl, CATALOG_SOURCE_URL)))
        .limit(1);
      if (existing) {
        // Nội dung không đổi và đã xử lý xong: khỏi tạo lại embedding (tốn phí).
        if (existing.content === content && existing.status === "ready") return null;
        await tx
          .update(schema.knowledgeDocuments)
          .set({ content, charCount: content.length, status: "pending", error: null })
          .where(eq(schema.knowledgeDocuments.id, existing.id));
        return existing.id;
      }
      const [doc] = await tx
        .insert(schema.knowledgeDocuments)
        .values({
          botId: bot.id,
          title: TITLE,
          source: "text",
          sourceUrl: CATALOG_SOURCE_URL,
          content,
          charCount: content.length,
          createdById: userId,
        })
        .returning({ id: schema.knowledgeDocuments.id });
      return doc!.id;
    });
    if (docId) await processDocument(docId);
  } catch (err) {
    console.error("[catalog] Không cập nhật được kiến thức của bot:", err);
  }
}
