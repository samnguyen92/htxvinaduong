import { requireUser } from "@/lib/auth";
import { PostEditor } from "../post-editor";

export const metadata = { title: "Viết bài mới" };

export default async function NewPostPage() {
  await requireUser();
  return (
    <PostEditor
      post={{ title: "", slug: "", excerpt: "", content: "", category: "news", coverImageId: null, status: "draft" }}
    />
  );
}
