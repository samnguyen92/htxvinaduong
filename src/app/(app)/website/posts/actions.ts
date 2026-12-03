"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { slugify } from "@/lib/site/slug";

export type ActionResult<T = object> = ({ ok: true; message?: string } & T) | { ok: false; error: string };

/** SVG bị loại vì có thể chứa mã script. */
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** Vercel giới hạn thân request 4,5 MB; ảnh đã thu nhỏ ở trình duyệt nên thường < 500 KB. */
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export async function uploadImage(formData: FormData): Promise<ActionResult<{ id: string; url: string }>> {
  const user = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Chưa chọn ảnh" };
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false, error: "Chỉ nhận ảnh JPG, PNG, WebP hoặc GIF" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "Ảnh quá lớn (tối đa 4 MB)" };
  const width = Number(formData.get("width")) || null;
  const height = Number(formData.get("height")) || null;

  const [row] = await db
    .insert(schema.media)
    .values({
      mimeType: file.type,
      data: Buffer.from(await file.arrayBuffer()),
      size: file.size,
      width,
      height,
      fileName: file.name.slice(0, 200) || null,
      uploadedById: user.id,
    })
    .returning({ id: schema.media.id });
  return { ok: true, id: row!.id, url: `/media/${row!.id}` };
}

const PostSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(3, "Tiêu đề quá ngắn").max(200, "Tiêu đề quá dài"),
  slug: z.string().trim().max(100),
  excerpt: z.string().trim().max(400, "Tóm tắt tối đa 400 ký tự"),
  content: z.string().max(100_000),
  category: z.enum(["news", "recruitment", "promotion"]),
  coverImageId: z.uuid().nullable(),
  /** keep: giữ trạng thái hiện tại · publish: đăng · unpublish: chuyển về nháp */
  intent: z.enum(["keep", "publish", "unpublish"]),
});

export type PostInput = z.input<typeof PostSchema>;

/** Làm mới các trang website có hiển thị tin. Truyền slug của bài để làm mới cả trang chi tiết. */
function revalidateSite(...slugs: (string | null | undefined)[]) {
  revalidatePath("/");
  revalidatePath("/tin-tuc");
  revalidatePath("/tin-tuc/[slug]", "page");
  for (const slug of new Set(slugs)) if (slug) revalidatePath(`/tin-tuc/${slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/website/posts");
}

export async function savePost(input: PostInput): Promise<ActionResult<{ id: string; slug: string }>> {
  const user = await requireUser();
  const parsed = PostSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { id, intent, ...data } = parsed.data;

  const slug = slugify(data.slug || data.title);
  if (!slug) return { ok: false, error: "Đường dẫn không hợp lệ" };
  const [dup] = await db
    .select({ id: schema.posts.id })
    .from(schema.posts)
    .where(id ? and(eq(schema.posts.slug, slug), ne(schema.posts.id, id)) : eq(schema.posts.slug, slug))
    .limit(1);
  if (dup) return { ok: false, error: `Đường dẫn "${slug}" đã được bài khác dùng` };

  const existing = id
    ? await db.query.posts.findFirst({
        where: eq(schema.posts.id, id),
        columns: { status: true, publishedAt: true, slug: true },
      })
    : undefined;
  if (id && !existing) return { ok: false, error: "Bài viết không còn tồn tại" };

  if (intent === "publish" && data.content.trim().length < 20) {
    return { ok: false, error: "Nội dung quá ngắn để đăng" };
  }
  const status =
    intent === "publish" ? "published" : intent === "unpublish" ? "draft" : (existing?.status ?? "draft");
  const publishedAt = status === "published" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null);

  const values = {
    ...data,
    slug,
    excerpt: data.excerpt || null,
    status,
    publishedAt,
  } as const;

  let postId = id;
  if (id) {
    await db.update(schema.posts).set(values).where(eq(schema.posts.id, id));
  } else {
    const [row] = await db
      .insert(schema.posts)
      .values({ ...values, authorId: user.id })
      .returning({ id: schema.posts.id });
    postId = row!.id;
  }

  // Cả slug cũ (nếu vừa đổi) để link cũ không còn hiện bài.
  revalidateSite(slug, existing?.slug);
  const message =
    intent === "publish" && existing?.status !== "published"
      ? "Đã đăng bài lên website"
      : intent === "unpublish"
        ? "Đã gỡ bài khỏi website"
        : status === "published"
          ? "Đã cập nhật bài trên website"
          : "Đã lưu nháp";
  return { ok: true, id: postId!, slug, message };
}

export async function deletePost(id: string): Promise<ActionResult> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Mã bài không hợp lệ" };
  const [row] = await db.delete(schema.posts).where(eq(schema.posts.id, id)).returning({ slug: schema.posts.slug });
  revalidateSite(row?.slug);
  return { ok: true, message: "Đã xoá bài viết" };
}
