"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowLeft,
  Bold,
  ExternalLink,
  Heading2,
  ImagePlus,
  Link2,
  List,
  Loader2,
  Quote,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/markdown";
import { slugify } from "@/lib/site/slug";
import { deletePost, savePost, uploadImage, type PostInput } from "./actions";
import { prepareImage } from "./resize-image";

export type EditorPost = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: "news" | "recruitment" | "promotion";
  coverImageId: string | null;
  status: "draft" | "published";
};

const CATEGORIES = [
  { value: "news", label: "Tin hợp tác xã" },
  { value: "recruitment", label: "Tuyển dụng" },
  { value: "promotion", label: "Khuyến mãi" },
] as const;

async function upload(file: File) {
  const { file: prepared, width, height } = await prepareImage(file);
  const fd = new FormData();
  fd.set("file", prepared);
  fd.set("width", String(width));
  fd.set("height", String(height));
  return uploadImage(fd);
}

export function PostEditor({ post }: { post: EditorPost }) {
  const router = useRouter();
  const [form, setForm] = useState(post);
  const [slugTouched, setSlugTouched] = useState(Boolean(post.id));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState<"cover" | "inline" | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const inlineInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update<K extends keyof EditorPost>(key: K, value: EditorPost[K]) {
    setDirty(true);
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
  }

  /** Bọc / chèn cú pháp Markdown tại vị trí con trỏ. */
  function insert(before: string, after = "", placeholder = "") {
    const el = contentRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    update("content", next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  }

  function linePrefix(prefix: string, placeholder: string) {
    const el = contentRef.current;
    const atLineStart = !el || el.selectionStart === 0 || el.value[el.selectionStart - 1] === "\n";
    insert((atLineStart ? "" : "\n") + prefix, "", placeholder);
  }

  async function onPickImage(kind: "cover" | "inline", file: File | undefined) {
    if (!file) return;
    setUploading(kind);
    try {
      const res = await upload(file);
      if (!res.ok) return void toast.error(res.error);
      if (kind === "cover") update("coverImageId", res.id);
      else insert(`\n![${file.name.replace(/\.[^.]+$/, "")}](${res.url})\n`);
    } catch {
      toast.error("Không đọc được ảnh này");
    } finally {
      setUploading(null);
    }
  }

  function save(intent: PostInput["intent"]) {
    start(async () => {
      const res = await savePost({ ...form, intent });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setDirty(false);
      const status = intent === "publish" ? "published" : intent === "unpublish" ? "draft" : form.status;
      setForm((f) => ({ ...f, id: res.id, slug: res.slug, status }));
      setSlugTouched(true);
      if (!form.id) router.replace(`/website/posts/${res.id}`);
      else router.refresh();
    });
  }

  function remove() {
    if (!form.id || !confirm("Xoá hẳn bài viết này? Không thể khôi phục.")) return;
    start(async () => {
      const res = await deletePost(form.id!);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setDirty(false);
      router.replace("/website/posts");
    });
  }

  const published = form.status === "published";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/website/posts" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Tất cả bài viết
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant={published ? "default" : "secondary"}>{published ? "Đang hiển thị" : "Bản nháp"}</Badge>
          {dirty && <span className="text-xs text-muted-foreground">Có thay đổi chưa lưu</span>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-4">
          <Input
            value={form.title}
            onChange={(e) => update("title", e.target.value)}
            placeholder="Tiêu đề bài viết"
            aria-label="Tiêu đề"
            className="h-12 text-lg font-semibold md:text-xl"
          />

          <div className="overflow-hidden rounded-xl border bg-background">
            <div className="flex flex-wrap items-center gap-1 border-b bg-muted/40 px-2 py-1.5">
              <div className="mr-2 flex rounded-lg bg-muted p-0.5 text-sm">
                {(["write", "preview"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded-md px-3 py-1 font-medium ${tab === t ? "bg-background shadow-sm" : "text-muted-foreground"}`}
                  >
                    {t === "write" ? "Soạn" : "Xem trước"}
                  </button>
                ))}
              </div>
              {tab === "write" && (
                <>
                  <ToolButton label="Tiêu đề mục" onClick={() => linePrefix("## ", "Tiêu đề mục")}>
                    <Heading2 />
                  </ToolButton>
                  <ToolButton label="In đậm" onClick={() => insert("**", "**", "chữ đậm")}>
                    <Bold />
                  </ToolButton>
                  <ToolButton label="Danh sách" onClick={() => linePrefix("- ", "Ý thứ nhất")}>
                    <List />
                  </ToolButton>
                  <ToolButton label="Trích dẫn" onClick={() => linePrefix("> ", "Trích dẫn")}>
                    <Quote />
                  </ToolButton>
                  <ToolButton label="Chèn liên kết" onClick={() => insert("[", "](https://)", "chữ hiển thị")}>
                    <Link2 />
                  </ToolButton>
                  <ToolButton label="Chèn ảnh" onClick={() => inlineInput.current?.click()} disabled={uploading === "inline"}>
                    {uploading === "inline" ? <Loader2 className="animate-spin" /> : <ImagePlus />}
                  </ToolButton>
                </>
              )}
            </div>
            {tab === "write" ? (
              <Textarea
                ref={contentRef}
                value={form.content}
                onChange={(e) => update("content", e.target.value)}
                placeholder={"Viết nội dung bài ở đây.\n\nMẹo: dòng bắt đầu bằng ## là tiêu đề mục, - là gạch đầu dòng, **chữ** là in đậm."}
                aria-label="Nội dung"
                className="min-h-[28rem] resize-y rounded-none border-0 px-4 py-3 font-mono text-sm leading-relaxed shadow-none focus-visible:ring-0"
              />
            ) : (
              <div className="min-h-[28rem] px-5 py-2">
                {form.content.trim() ? (
                  <Markdown>{form.content}</Markdown>
                ) : (
                  <p className="py-10 text-center text-sm text-muted-foreground">Chưa có nội dung</p>
                )}
              </div>
            )}
          </div>
          <input
            ref={inlineInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => {
              void onPickImage("inline", e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        <aside className="space-y-4">
          <div className="space-y-2 rounded-xl border bg-background p-4">
            {published ? (
              <>
                <Button className="w-full" disabled={pending} onClick={() => save("keep")}>
                  {pending && <Loader2 className="animate-spin" />} Cập nhật bài
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" disabled={pending} onClick={() => save("unpublish")}>
                    Gỡ bài
                  </Button>
                  <Button
                    variant="outline"
                    render={<a href={`/tin-tuc/${form.slug}`} target="_blank" rel="noopener noreferrer" />}
                    nativeButton={false}
                  >
                    <ExternalLink /> Xem
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Button className="w-full" disabled={pending} onClick={() => save("publish")}>
                  {pending && <Loader2 className="animate-spin" />} Đăng lên website
                </Button>
                <Button variant="outline" className="w-full" disabled={pending} onClick={() => save("keep")}>
                  Lưu nháp
                </Button>
              </>
            )}
          </div>

          <div className="space-y-4 rounded-xl border bg-background p-4">
            <div className="space-y-1.5">
              <Label htmlFor="category">Chuyên mục</Label>
              <NativeSelect
                id="category"
                value={form.category}
                onChange={(e) => update("category", e.target.value as EditorPost["category"])}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label>Ảnh bìa</Label>
              {form.coverImageId ? (
                <div className="relative overflow-hidden rounded-lg border">
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh tải lên từ CSDL */}
                  <img src={`/media/${form.coverImageId}`} alt="" className="aspect-[16/9] w-full object-cover" />
                  <button
                    type="button"
                    aria-label="Bỏ ảnh bìa"
                    onClick={() => update("coverImageId", null)}
                    className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => coverInput.current?.click()}
                  disabled={uploading === "cover"}
                  className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-muted/50"
                >
                  {uploading === "cover" ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                  {uploading === "cover" ? "Đang tải ảnh..." : "Chọn ảnh bìa"}
                </button>
              )}
              <input
                ref={coverInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                hidden
                onChange={(e) => {
                  void onPickImage("cover", e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <p className="text-xs text-muted-foreground">Nên dùng ảnh ngang. Ảnh được tự thu nhỏ khi tải lên.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="excerpt">Tóm tắt</Label>
              <Textarea
                id="excerpt"
                value={form.excerpt}
                onChange={(e) => update("excerpt", e.target.value)}
                rows={3}
                maxLength={400}
                placeholder="1–2 câu hiện ở danh sách tin và khi chia sẻ link lên Zalo, Facebook"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="slug">Đường dẫn</Label>
              <div className="flex items-center rounded-lg border text-sm focus-within:ring-3 focus-within:ring-ring/50">
                <span className="pl-2.5 text-muted-foreground">/tin-tuc/</span>
                <input
                  id="slug"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    update("slug", e.target.value);
                  }}
                  onBlur={() => setForm((f) => ({ ...f, slug: slugify(f.slug || f.title) }))}
                  className="h-8 min-w-0 flex-1 bg-transparent pr-2.5 outline-none"
                />
              </div>
              {published && <p className="text-xs text-muted-foreground">Đổi đường dẫn sẽ làm link cũ đã chia sẻ không mở được.</p>}
            </div>
          </div>

          {form.id && (
            <Button variant="ghost" className="w-full text-destructive hover:text-destructive" disabled={pending} onClick={remove}>
              <Trash2 /> Xoá bài viết
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}

function ToolButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button type="button" variant="ghost" size="icon-sm" title={label} aria-label={label} onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  );
}
