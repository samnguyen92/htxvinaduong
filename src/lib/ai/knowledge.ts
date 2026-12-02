import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOpenRouterConfig } from "./config";
import { embed, embedOne } from "./openrouter";
import { chunkText } from "./text";

/** Cắt nhỏ + tạo embedding cho một tài liệu. Ghi trạng thái vào DB, không ném lỗi ra ngoài. */
export async function processDocument(documentId: string) {
  const doc = await db.query.knowledgeDocuments.findFirst({
    where: eq(schema.knowledgeDocuments.id, documentId),
  });
  if (!doc) return;

  await db
    .update(schema.knowledgeDocuments)
    .set({ status: "processing", error: null })
    .where(eq(schema.knowledgeDocuments.id, documentId));

  try {
    const content = doc.content ?? "";
    if (!content.trim()) throw new Error("Tài liệu không có nội dung văn bản (có thể là file scan/ảnh).");
    const cfg = await requireOpenRouterConfig();
    // Gắn tiêu đề vào mỗi đoạn để embedding hiểu ngữ cảnh tốt hơn.
    const chunks = chunkText(content);
    const vectors = await embed(
      cfg.apiKey,
      cfg.embeddingModel,
      chunks.map((c) => `${doc.title}\n\n${c}`),
    );

    await db.transaction(async (tx) => {
      await tx.delete(schema.knowledgeChunks).where(eq(schema.knowledgeChunks.documentId, documentId));
      if (chunks.length) {
        await tx.insert(schema.knowledgeChunks).values(
          chunks.map((c, i) => ({
            documentId,
            botId: doc.botId,
            position: i,
            content: c,
            embedding: vectors[i],
          })),
        );
      }
      await tx
        .update(schema.knowledgeDocuments)
        .set({ status: "ready", chunkCount: chunks.length, error: null })
        .where(eq(schema.knowledgeDocuments.id, documentId));
    });
  } catch (e) {
    await db
      .update(schema.knowledgeDocuments)
      .set({ status: "error", error: e instanceof Error ? e.message : String(e) })
      .where(eq(schema.knowledgeDocuments.id, documentId));
  }
}

/** Văn bản dùng để tạo embedding cho cặp hỏi-đáp: chủ yếu dựa vào câu hỏi. */
export function qaEmbeddingText(question: string, answer: string) {
  return `${question}\n${answer.slice(0, 300)}`;
}

/** Tạo embedding cho một cặp hỏi-đáp. Trả về false nếu lỗi (cặp vẫn được lưu, sẽ tạo lại sau). */
export async function embedQaPair(id: string): Promise<boolean> {
  const qa = await db.query.qaPairs.findFirst({ where: eq(schema.qaPairs.id, id) });
  if (!qa) return false;
  try {
    const cfg = await requireOpenRouterConfig();
    const embedding = await embedOne(cfg.apiKey, cfg.embeddingModel, qaEmbeddingText(qa.question, qa.answer));
    await db.update(schema.qaPairs).set({ embedding }).where(eq(schema.qaPairs.id, id));
    return true;
  } catch {
    await db.update(schema.qaPairs).set({ embedding: null }).where(eq(schema.qaPairs.id, id));
    return false;
  }
}

/** Tạo lại embedding cho các cặp hỏi-đáp chưa có (ví dụ lúc trước chưa nhập API key). */
export async function reindexMissingQa(botId: string) {
  const rows = await db.query.qaPairs.findMany({
    where: and(eq(schema.qaPairs.botId, botId), isNull(schema.qaPairs.embedding)),
    columns: { id: true, question: true, answer: true },
  });
  if (!rows.length) return 0;
  const cfg = await requireOpenRouterConfig();
  const vectors = await embed(
    cfg.apiKey,
    cfg.embeddingModel,
    rows.map((r) => qaEmbeddingText(r.question, r.answer)),
  );
  for (let i = 0; i < rows.length; i++) {
    await db.update(schema.qaPairs).set({ embedding: vectors[i] }).where(eq(schema.qaPairs.id, rows[i]!.id));
  }
  return rows.length;
}
