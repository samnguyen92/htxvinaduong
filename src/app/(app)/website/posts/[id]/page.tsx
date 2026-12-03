import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { PostEditor } from "../post-editor";

export const metadata = { title: "Sửa bài viết" };

export default async function EditPostPage(props: PageProps<"/website/posts/[id]">) {
  await requireUser();
  const { id } = await props.params;
  if (!z.uuid().safeParse(id).success) notFound();
  const post = await db.query.posts.findFirst({ where: eq(schema.posts.id, id) });
  if (!post) notFound();
  return (
    <PostEditor
      key={post.id}
      post={{
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt ?? "",
        content: post.content,
        category: post.category,
        coverImageId: post.coverImageId,
        status: post.status,
      }}
    />
  );
}
