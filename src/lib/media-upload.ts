import "server-only";
import { db, schema } from "@/db";

/** SVG bị loại vì có thể chứa mã script. */
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** Vercel giới hạn thân request 4,5 MB; ảnh đã thu nhỏ ở trình duyệt nên thường < 500 KB. */
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Lưu ảnh tải lên vào bảng media; trả về id hoặc lỗi. */
export async function saveUploadedImage(formData: FormData, uploadedById: string | null) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false as const, error: "Chưa chọn ảnh" };
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false as const, error: "Chỉ nhận ảnh JPG, PNG, WebP hoặc GIF" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false as const, error: "Ảnh quá lớn (tối đa 4 MB)" };
  const [row] = await db
    .insert(schema.media)
    .values({
      mimeType: file.type,
      data: Buffer.from(await file.arrayBuffer()),
      size: file.size,
      width: Number(formData.get("width")) || null,
      height: Number(formData.get("height")) || null,
      fileName: file.name.slice(0, 200) || null,
      uploadedById,
    })
    .returning({ id: schema.media.id });
  return { ok: true as const, id: row!.id };
}
