import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft } from "lucide-react";
import { Container, ContactCta, PostCardView } from "../../../_components/parts";
import { Markdown } from "@/components/markdown";
import { CATEGORY_SLUGS, categoryLabel, formatPostDate, getPublishedPost, mediaUrl, relatedPosts } from "@/lib/site/posts";
import { toCardView } from "@/lib/site/post-card";

// Bài viết được tạo khi có người xem lần đầu rồi lưu cache; đăng/sửa bài sẽ làm mới ngay (revalidatePath).
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

const loadPost = cache(getPublishedPost);

export async function generateMetadata(props: PageProps<"/tin-tuc/[slug]">): Promise<Metadata> {
  const post = await loadPost((await props.params).slug);
  if (!post) return {};
  const image = mediaUrl(post.coverImageId);
  return {
    title: post.title,
    alternates: { canonical: `/tin-tuc/${post.slug}` },
    description: post.excerpt ?? undefined,
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt ?? undefined,
      publishedTime: post.publishedAt?.toISOString(),
      // Bài không có ảnh bìa dùng ảnh chia sẻ chung của website.
      images: [image ?? "/brand/og.png"],
    },
  };
}

export default async function PostPage(props: PageProps<"/tin-tuc/[slug]">) {
  const post = await loadPost((await props.params).slug);
  if (!post) notFound();
  const related = await relatedPosts(post);
  const cover = mediaUrl(post.coverImageId);

  return (
    <>
      <article>
        <header className="border-b bg-muted/50">
          <Container className="max-w-3xl py-10 sm:py-14">
            <Link href="/tin-tuc" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" /> Tin tức
            </Link>
            <p className="mt-6 text-sm font-medium text-muted-foreground">
              <Link href={`/tin-tuc?chuyen-muc=${CATEGORY_SLUGS[post.category]}`} className="font-semibold text-primary hover:underline">
                {categoryLabel(post.category)}
              </Link>{" "}
              · <time dateTime={post.publishedAt?.toISOString()}>{formatPostDate(post.publishedAt)}</time>
            </p>
            <h1 className="mt-3 text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">{post.title}</h1>
            {post.excerpt && <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{post.excerpt}</p>}
          </Container>
        </header>
        <Container className="max-w-3xl py-10 sm:py-12">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
            <img src={cover} alt="" className="mb-8 w-full rounded-2xl border" />
          )}
          <Markdown>{post.content}</Markdown>
        </Container>
      </article>

      {related.length > 0 && (
        <section className="border-t bg-muted/50 py-12 sm:py-16">
          <Container className="space-y-6">
            <h2 className="text-xl font-bold">Tin liên quan</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <PostCardView key={p.id} post={toCardView(p)} />
              ))}
            </div>
          </Container>
        </section>
      )}

      <ContactCta lang="vi" />
    </>
  );
}
