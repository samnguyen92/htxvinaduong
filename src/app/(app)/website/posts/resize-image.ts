/**
 * Thu nhỏ ảnh ngay trên trình duyệt trước khi tải lên (cạnh dài tối đa 1600px, WebP chất lượng 0,85)
 * để ảnh nhẹ, tải nhanh và không vượt giới hạn 4,5 MB của Vercel. GIF giữ nguyên để không mất ảnh động.
 */
export async function prepareImage(file: File, maxSide = 1600): Promise<{ file: File; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  if (file.type === "image/gif") {
    bitmap.close();
    return { file, width, height };
  }
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  // Một số trình duyệt cũ không xuất được WebP: dùng file gốc nếu đã đủ nhỏ.
  if (!blob || blob.type !== "image/webp") return { file, width, height };
  const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
  return { file: new File([blob], name, { type: "image/webp" }), width: w, height: h };
}
