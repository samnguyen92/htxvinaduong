"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { processDocument } from "@/lib/ai/knowledge";
import { extractFromFile, extractFromUrl, normalizeText } from "@/lib/ai/text";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const MAX_FILE_BYTES = 10 * 1024 * 1024;

async function createAndProcess(values: {
  title: string;
  source: "file" | "url" | "text";
  content: string;
  sourceUrl?: string;
  mimeType?: string;
  userId: string;
}) {
  const bot = await getDefaultBot();
  const [doc] = await db
    .insert(schema.knowledgeDocuments)
    .values({
      botId: bot.id,
      title: values.title.slice(0, 200),
      source: values.source,
      sourceUrl: values.sourceUrl,
      mimeType: values.mimeType,
      content: values.content,
      charCount: values.content.length,
      createdById: values.userId,
    })
    .returning({ id: schema.knowledgeDocuments.id });
  // Cắt nhỏ + tạo embedding sau khi đã trả phản hồi cho người dùng.
  after(() => processDocument(doc!.id));
  revalidatePath("/train/knowledge");
}

export async function addFiles(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { ok: false, error: "Vui lòng chọn ít nhất một file" };

  const errors: string[] = [];
  let added = 0;
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      errors.push(`${file.name}: vượt quá 10MB`);
      continue;
    }
    try {
      const content = await extractFromFile(file.name, file.type, Buffer.from(await file.arrayBuffer()));
      if (!content) throw new Error("không đọc được nội dung chữ (file scan/ảnh?)");
      await createAndProcess({
        title: file.name.replace(/\.[^.]+$/, ""),
        source: "file",
        content,
        mimeType: file.type || undefined,
        userId: user.id,
      });
      added++;
    } catch (e) {
      errors.push(`${file.name}: ${e instanceof Error ? e.message : "lỗi không xác định"}`);
    }
  }
  if (!added) return { ok: false, error: errors.join("; ") };
  return {
    ok: true,
    message: `Đã thêm ${added} tài liệu, đang xử lý…` + (errors.length ? ` (lỗi: ${errors.join("; ")})` : ""),
  };
}

export async function addUrl(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const url = String(formData.get("url") ?? "").trim();
  if (!url) return { ok: false, error: "Vui lòng nhập link" };
  try {
    const { title, text } = await extractFromUrl(url);
    if (text.length < 50) return { ok: false, error: "Trang này gần như không có nội dung chữ" };
    await createAndProcess({ title, source: "url", content: text, sourceUrl: url, userId: user.id });
    return { ok: true, message: `Đã thêm "${title}", đang xử lý…` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Không đọc được trang" };
  }
}

export async function addText(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const content = normalizeText(String(formData.get("content") ?? ""));
  if (!title) return { ok: false, error: "Vui lòng nhập tiêu đề" };
  if (content.length < 20) return { ok: false, error: "Nội dung quá ngắn" };
  await createAndProcess({ title, source: "text", content, userId: user.id });
  return { ok: true, message: `Đã thêm "${title}", đang xử lý…` };
}

export async function deleteDocument(id: string): Promise<ActionResult> {
  await requireUser();
  await db.delete(schema.knowledgeDocuments).where(eq(schema.knowledgeDocuments.id, id));
  revalidatePath("/train/knowledge");
  return { ok: true, message: "Đã xoá tài liệu" };
}

export async function reprocessDocument(id: string): Promise<ActionResult> {
  await requireUser();
  await db
    .update(schema.knowledgeDocuments)
    .set({ status: "pending", error: null })
    .where(eq(schema.knowledgeDocuments.id, id));
  after(() => processDocument(id));
  revalidatePath("/train/knowledge");
  return { ok: true, message: "Đang xử lý lại…" };
}

export async function getDocumentContent(id: string) {
  await requireUser();
  const doc = await db.query.knowledgeDocuments.findFirst({
    where: eq(schema.knowledgeDocuments.id, id),
    columns: { title: true, content: true },
  });
  return doc ? { title: doc.title, content: doc.content ?? "" } : null;
}
