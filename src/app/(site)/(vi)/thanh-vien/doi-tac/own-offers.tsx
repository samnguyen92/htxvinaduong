"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, ImagePlus, Loader2, MousePointerClick, Pencil, Plus, Send } from "lucide-react";
import { cn } from "cn";
import { prepareImage } from "@/app/(app)/website/posts/resize-image";
import type { OwnerOffer } from "@/lib/partners";
import { formatDate } from "@/lib/member-services-shared";
import { OFFER_STATUS_COLORS, OFFER_STATUS_LABELS } from "@/lib/partners-shared";
import { saveOwnOffer, setOwnOfferHidden, uploadPartnerImage } from "../actions";
import { Field, FormMessage, fieldClass, primaryButton } from "../_parts/ui";

type Form = {
  id?: string;
  title: string;
  description: string;
  imageId: string;
  url: string;
  couponCode: string;
  discountText: string;
  validFrom: string;
  validTo: string;
};
const EMPTY: Form = { title: "", description: "", imageId: "", url: "", couponCode: "", discountText: "", validFrom: "", validTo: "" };

export function OwnOffers({ offers }: { offers: OwnerOffer[] }) {
  const router = useRouter();
  const [form, setForm] = useState<Form | null>(null);
  const [state, setState] = useState<{ ok?: string; error?: string }>();
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function edit(o?: OwnerOffer) {
    setState(undefined);
    setForm(
      o
        ? {
            id: o.id,
            title: o.title,
            description: o.description ?? "",
            imageId: o.imageId ?? "",
            url: o.url,
            couponCode: o.couponCode ?? "",
            discountText: o.discountText ?? "",
            validFrom: o.validFrom ?? "",
            validTo: o.validTo ?? "",
          }
        : EMPTY,
    );
  }

  async function pick(file?: File) {
    if (!file || !form) return;
    setUploading(true);
    try {
      const { file: f, width, height } = await prepareImage(file, 1200);
      const fd = new FormData();
      fd.set("file", f);
      fd.set("width", String(width));
      fd.set("height", String(height));
      const r = await uploadPartnerImage(fd);
      if (r.ok) setForm({ ...form, imageId: r.id });
      else setState({ error: r.error });
    } catch {
      setState({ error: "Không đọc được ảnh này" });
    } finally {
      setUploading(false);
    }
  }

  function save() {
    if (!form) return;
    start(async () => {
      const r = await saveOwnOffer(form);
      if (r.ok) {
        setForm(null);
        setState({ ok: r.message });
        router.refresh();
      } else setState({ error: r.error });
    });
  }

  function toggle(o: OwnerOffer) {
    start(async () => {
      const r = await setOwnOfferHidden(o.id, o.status !== "hidden");
      setState(r.ok ? { ok: r.message } : { error: r.error });
      router.refresh();
    });
  }

  const set = (patch: Partial<Form>) => form && setForm({ ...form, ...patch });

  return (
    <div className="space-y-4">
      {!form && <FormMessage state={state} />}
      {offers.length === 0 && !form && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Chưa có ưu đãi nào.</p>
      )}
      {!form &&
        offers.map((o) => (
          <article key={o.id} className="flex flex-wrap gap-4 rounded-xl border p-4">
            {o.imageId && (
              // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
              <img src={`/media/${o.imageId}`} alt="" className="h-20 w-32 rounded-lg border object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{o.title}</h3>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", OFFER_STATUS_COLORS[o.status])}>
                  {OFFER_STATUS_LABELS[o.status]}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {[o.discountText, o.couponCode && `Mã ${o.couponCode}`, o.validTo && `đến ${formatDate(o.validTo)}`].filter(Boolean).join(" · ")}
              </p>
              {o.status === "rejected" && o.rejectReason && <p className="mt-1 text-sm text-red-700">Lý do từ chối: {o.rejectReason}</p>}
              <p className="mt-1 inline-flex items-center gap-1 text-sm">
                <MousePointerClick className="size-4 text-primary" /> {o.clicks.total} lượt bấm ({o.clicks.last30} trong 30 ngày)
              </p>
            </div>
            <div className="flex items-start gap-1.5">
              <button type="button" onClick={() => edit(o)} className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm hover:bg-muted">
                <Pencil className="size-3.5" /> Sửa
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => toggle(o)}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm hover:bg-muted"
              >
                {o.status === "hidden" ? <Send className="size-3.5" /> : <EyeOff className="size-3.5" />}
                {o.status === "hidden" ? "Gửi duyệt lại" : "Ẩn"}
              </button>
            </div>
          </article>
        ))}
      {!form && (
        <button type="button" onClick={() => edit()} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Plus className="size-4" /> Thêm ưu đãi
        </button>
      )}

      {form && (
        <div className="space-y-4 rounded-xl border p-4">
          <h3 className="font-semibold">{form.id ? "Sửa ưu đãi" : "Thêm ưu đãi"}</h3>
          <Field label="Tên ưu đãi">
            <input className={fieldClass} name="offer-title" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Thay nhớt giảm 15% cho tài xế HTX" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mức ưu đãi (hiện nổi bật)">
              <input className={fieldClass} name="offer-discount" value={form.discountText} onChange={(e) => set({ discountText: e.target.value })} placeholder="Giảm 15%" />
            </Field>
            <Field label="Mã coupon" hint="Chỉ thành viên HTX và khách được giới thiệu thấy">
              <input className={fieldClass} name="offer-coupon" value={form.couponCode} onChange={(e) => set({ couponCode: e.target.value.toUpperCase() })} placeholder="VINADUONG15" />
            </Field>
          </div>
          <Field label="Link trang ưu đãi của bạn">
            <input className={fieldClass} name="offer-url" inputMode="url" value={form.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://..." />
          </Field>
          <Field label="Mô tả">
            <textarea className={fieldClass} name="offer-desc" rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Áp dụng cho..., điều kiện..." />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Bắt đầu (không bắt buộc)">
              <input type="date" className={fieldClass} name="offer-from" value={form.validFrom} onChange={(e) => set({ validFrom: e.target.value })} />
            </Field>
            <Field label="Kết thúc (không bắt buộc)">
              <input type="date" className={fieldClass} name="offer-to" value={form.validTo} onChange={(e) => set({ validTo: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {form.imageId && (
              // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
              <img src={`/media/${form.imageId}`} alt="" className="h-20 w-32 rounded-lg border object-cover" />
            )}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm hover:bg-muted">
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {form.imageId ? "Đổi ảnh" : "Thêm ảnh"}
            </button>
            {form.imageId && (
              <button type="button" onClick={() => set({ imageId: "" })} className="text-sm text-muted-foreground hover:underline">
                Bỏ ảnh
              </button>
            )}
          </div>
          <FormMessage state={state} />
          <div className="flex gap-2">
            <button type="button" disabled={pending || uploading} onClick={save} className={cn(primaryButton, "w-auto px-6")}>
              {pending && <Loader2 className="size-4 animate-spin" />} Gửi duyệt
            </button>
            <button type="button" onClick={() => setForm(null)} className="rounded-full px-4 py-2 text-sm hover:bg-muted">
              Huỷ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
