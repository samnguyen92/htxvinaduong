"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ExternalLink, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/markdown";
import { formatPrice, productPath } from "@/lib/site/catalog-shared";
import { slugify } from "@/lib/site/slug";
import { uploadImage } from "../posts/actions";
import { prepareImage } from "../posts/resize-image";
import { deleteProduct, saveProduct } from "./actions";

export type EditorProduct = {
  id?: string;
  name: string;
  slug: string;
  categoryId: string | null;
  price: string;
  oldPrice: string;
  summary: string;
  description: string;
  imageId: string | null;
  published: boolean;
  sortOrder: number;
};

const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/gif";

/** "320000" → "320.000₫" để xem trước; nhập sai thì null. */
function previewPrice(v: string) {
  const digits = v.replace(/[.,\s₫đĐvndVND]/g, "");
  return /^\d{1,10}$/.test(digits) ? formatPrice(Number(digits)) : null;
}

export function ProductEditor({ product, categories }: { product: EditorProduct; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [form, setForm] = useState(product);
  const [slugTouched, setSlugTouched] = useState(Boolean(product.id));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update<K extends keyof EditorProduct>(key: K, value: EditorProduct[K]) {
    setDirty(true);
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
  }

  async function onPickImage(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const { file: prepared, width, height } = await prepareImage(file);
      const fd = new FormData();
      fd.set("file", prepared);
      fd.set("width", String(width));
      fd.set("height", String(height));
      const res = await uploadImage(fd);
      if (!res.ok) return void toast.error(res.error);
      update("imageId", res.id);
    } catch {
      toast.error("Không đọc được ảnh này");
    } finally {
      setUploading(false);
    }
  }

  function save() {
    start(async () => {
      const res = await saveProduct(form);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setDirty(false);
      setForm((f) => ({ ...f, id: res.id, slug: res.slug }));
      setSlugTouched(true);
      if (!form.id) router.replace(`/website/products/${res.id}`);
      else router.refresh();
    });
  }

  function remove() {
    if (!form.id || !confirm("Xoá hẳn sản phẩm này? Nếu chỉ muốn tạm ẩn (ví dụ hết hàng), hãy tắt \"Hiển thị trên website\".")) return;
    start(async () => {
      const res = await deleteProduct(form.id!);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setDirty(false);
      router.replace("/website/products");
    });
  }

  const price = previewPrice(form.price);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/website/products" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Tất cả sản phẩm
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant={form.published ? "default" : "secondary"}>{form.published ? "Đang hiển thị" : "Đang ẩn"}</Badge>
          {dirty && <span className="text-xs text-muted-foreground">Có thay đổi chưa lưu</span>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-4">
          <Input
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="Tên sản phẩm"
            aria-label="Tên sản phẩm"
            maxLength={200}
            className="h-12 text-lg font-semibold md:text-xl"
          />

          <div className="grid gap-4 rounded-xl border bg-background p-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="price">Giá bán (đồng)</Label>
              <Input id="price" inputMode="numeric" value={form.price} onChange={(e) => update("price", e.target.value)} placeholder="Ví dụ 320000" />
              <p className="text-xs text-muted-foreground">
                {form.price.trim() ? (price ? `Hiện trên website: ${price}` : "Chỉ nhập số") : "Để trống: website hiện \"Liên hệ\""}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="oldPrice">Giá cũ (không bắt buộc)</Label>
              <Input id="oldPrice" inputMode="numeric" value={form.oldPrice} onChange={(e) => update("oldPrice", e.target.value)} placeholder="Hiện gạch ngang khi giảm giá" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="summary">Mô tả ngắn</Label>
              <Textarea
                id="summary"
                value={form.summary}
                maxLength={400}
                rows={2}
                onChange={(e) => update("summary", e.target.value)}
                placeholder="1–2 câu dưới giá, cũng dùng khi chia sẻ link lên Zalo, Facebook"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border bg-background">
            <div className="flex items-center gap-2 border-b bg-muted/40 px-2 py-1.5">
              <div className="flex rounded-lg bg-muted p-0.5 text-sm">
                {(["write", "preview"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={cn("rounded-md px-3 py-1 font-medium", tab === t ? "bg-background shadow-sm" : "text-muted-foreground")}
                  >
                    {t === "write" ? "Mô tả chi tiết" : "Xem trước"}
                  </button>
                ))}
              </div>
            </div>
            {tab === "write" ? (
              <Textarea
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder={"Thông số, công dụng, dòng xe phù hợp, bảo hành...\n\nMẹo: dòng bắt đầu bằng - là gạch đầu dòng, **chữ** là in đậm."}
                aria-label="Mô tả chi tiết"
                className="min-h-72 resize-y rounded-none border-0 px-4 py-3 font-mono text-sm leading-relaxed shadow-none focus-visible:ring-0"
              />
            ) : (
              <div className="min-h-72 px-5 py-2">
                {form.description.trim() ? <Markdown>{form.description}</Markdown> : <p className="py-10 text-center text-sm text-muted-foreground">Chưa có mô tả</p>}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-xl border bg-background p-4">
            <Button className="w-full" disabled={pending || uploading} onClick={save}>
              {pending && <Loader2 className="animate-spin" />} {form.id ? "Lưu thay đổi" : "Tạo sản phẩm"}
            </Button>
            <label className="flex items-center justify-between gap-3 text-sm">
              Hiển thị trên website
              <Switch checked={form.published} onCheckedChange={(v) => update("published", v)} />
            </label>
            {form.id && product.published && (
              <Button variant="outline" className="w-full" nativeButton={false} render={<a href={productPath(product.slug)} target="_blank" rel="noopener noreferrer" />}>
                <ExternalLink /> Xem trên website
              </Button>
            )}
          </div>

          <div className="space-y-4 rounded-xl border bg-background p-4">
            <div className="space-y-1.5">
              <Label>Ảnh sản phẩm</Label>
              {form.imageId ? (
                <div className="relative overflow-hidden rounded-lg border bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh tải lên từ CSDL */}
                  <img src={`/media/${form.imageId}`} alt="" className="aspect-square w-full object-contain p-2" />
                  <button
                    type="button"
                    aria-label="Bỏ ảnh"
                    onClick={() => update("imageId", null)}
                    className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => imageInput.current?.click()}
                  disabled={uploading}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-muted/50"
                >
                  {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                  {uploading ? "Đang tải ảnh..." : "Chọn ảnh"}
                </button>
              )}
              <input
                ref={imageInput}
                type="file"
                accept={IMAGE_TYPES}
                hidden
                onChange={(e) => {
                  void onPickImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <p className="text-xs text-muted-foreground">Nên dùng ảnh vuông, nền trắng. Ảnh được tự thu nhỏ khi tải lên.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category">Danh mục</Label>
              <NativeSelect id="category" value={form.categoryId ?? ""} onChange={(e) => update("categoryId", e.target.value || null)}>
                <option value="">Chưa phân loại</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sortOrder">Thứ tự hiển thị</Label>
              <Input
                id="sortOrder"
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) => update("sortOrder", Math.max(0, Number(e.target.value) || 0))}
              />
              <p className="text-xs text-muted-foreground">Số nhỏ hiện trước trong cùng danh mục.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="slug">Đường dẫn</Label>
              <div className="flex items-center rounded-lg border text-sm focus-within:ring-3 focus-within:ring-ring/50">
                <span className="pl-2.5 text-muted-foreground">/san-pham/</span>
                <input
                  id="slug"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    update("slug", e.target.value);
                  }}
                  onBlur={() => setForm((f) => ({ ...f, slug: slugify(f.slug || f.name) }))}
                  className="h-8 min-w-0 flex-1 bg-transparent pr-2.5 outline-none"
                />
              </div>
            </div>
          </div>

          {form.id && (
            <Button variant="ghost" className="w-full text-destructive hover:text-destructive" disabled={pending} onClick={remove}>
              <Trash2 /> Xoá sản phẩm
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}
