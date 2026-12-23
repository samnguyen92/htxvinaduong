"use client";

import { useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, ExternalLink, EyeOff, Handshake, ImagePlus, Loader2, Pencil, Plus, Receipt, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { OfferStatus } from "@/db/schema";
import type { AdminOffer, AdminPartner, OfferFilter } from "@/lib/partners";
import { formatDate } from "@/lib/member-services-shared";
import { commissionAmount, formatVnd } from "@/lib/members-shared";
import { OFFER_STATUS_COLORS, OFFER_STATUS_LABELS, PARTNER_STATUS_LABELS, partnerPath } from "@/lib/partners-shared";
import { slugify } from "@/lib/site/slug";
import { prepareImage } from "../../website/posts/resize-image";
import { uploadImage } from "../../website/posts/actions";
import type { ActionResult } from "../actions";
import { deleteOffer, deletePartner, recordPartnerOrder, saveOffer, savePartner, setOfferStatus } from "../partner-actions";

type PartnerMember = { id: string; name: string; phone: string; status: string };

function money(v: string) {
  return Number(v.replace(/\D/g, "")) || 0;
}
function moneyInput(n: number) {
  return n ? n.toLocaleString("vi-VN") : "";
}

function useRun() {
  const router = useRouter();
  const [busy, start] = useTransition();
  function run(fn: () => Promise<ActionResult>, after?: () => void) {
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message ?? "Đã lưu");
        after?.();
      } else toast.error(r.error);
      router.refresh();
    });
  }
  return { busy, run };
}

function ImagePicker({ value, onChange, label }: { value: string; onChange: (id: string) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  async function pick(file?: File) {
    if (!file) return;
    setLoading(true);
    try {
      const { file: f, width, height } = await prepareImage(file, 1200);
      const fd = new FormData();
      fd.set("file", f);
      fd.set("width", String(width));
      fd.set("height", String(height));
      const r = await uploadImage(fd);
      if (r.ok) onChange(r.id);
      else toast.error(r.error);
    } catch {
      toast.error("Không đọc được ảnh này");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="flex items-center gap-3">
      {value && (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
        <img src={`/media/${value}`} alt="" className="h-16 w-24 rounded-md border bg-white object-contain" />
      )}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => ref.current?.click()}>
        {loading ? <Loader2 className="animate-spin" /> : <ImagePlus />} {value ? "Đổi" : label}
      </Button>
      {value && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
          Bỏ
        </Button>
      )}
    </div>
  );
}

export function PartnersAdmin({
  partners,
  offers,
  filter,
  counts,
  partnerMembers,
  defaultRate,
}: {
  partners: AdminPartner[];
  offers: AdminOffer[];
  filter: OfferFilter;
  counts: { pending: number; approved: number };
  partnerMembers: PartnerMember[];
  defaultRate: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [editPartner, setEditPartner] = useState<AdminPartner | "new" | null>(null);
  const [editOffer, setEditOffer] = useState<AdminOffer | { partnerId: string } | null>(null);
  const [order, setOrder] = useState<AdminOffer | null>(null);
  const { busy, run } = useRun();

  function apply(patch: Partial<OfferFilter>) {
    const next = { ...filter, ...patch };
    const sp = new URLSearchParams();
    sp.set("status", next.status);
    if (next.partner) sp.set("partner", next.partner);
    router.replace(`${pathname}?${sp}`);
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Đối tác ({partners.length})</h2>
          <Button onClick={() => setEditPartner("new")}>
            <Plus /> Thêm đối tác
          </Button>
        </div>
        {partners.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Chưa có đối tác. Bấm Thêm đối tác để bắt đầu.</Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {partners.map((p) => (
              <Card key={p.id} className="flex flex-row items-start gap-3 p-4" data-partner={p.slug}>
                {p.logoId ? (
                  // eslint-disable-next-line @next/next/no-img-element -- logo đã thu nhỏ khi tải lên
                  <img src={`/media/${p.logoId}`} alt="" className="size-12 rounded-lg border bg-white object-contain p-0.5" />
                ) : (
                  <span className="flex size-12 items-center justify-center rounded-lg border bg-muted">
                    <Handshake className="size-5 text-muted-foreground" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {PARTNER_STATUS_LABELS[p.status]} · {p.offers} ưu đãi{p.pending > 0 && <b className="text-amber-700"> · {p.pending} chờ duyệt</b>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.memberName ? `Tài khoản: ${p.memberName} · ${p.memberPhone}` : "Chưa gắn tài khoản đối tác"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Button size="sm" variant="outline" onClick={() => setEditOffer({ partnerId: p.id })}>
                      <Plus /> Ưu đãi
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditPartner(p)}>
                      <Pencil /> Sửa
                    </Button>
                    <Button size="sm" variant="ghost" nativeButton={false} render={<a href={partnerPath(p.slug)} target="_blank" rel="noopener" />}>
                      <ExternalLink /> Xem
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-semibold">Ưu đãi</h2>
          <Button variant={filter.status === "pending" ? "default" : "outline"} size="sm" onClick={() => apply({ status: filter.status === "pending" ? "all" : "pending" })}>
            Chờ duyệt ({counts.pending})
          </Button>
          <NativeSelect value={filter.status} onChange={(e) => apply({ status: e.target.value as OfferFilter["status"] })} className="w-40" aria-label="Trạng thái">
            <option value="all">Tất cả trạng thái</option>
            {(Object.keys(OFFER_STATUS_LABELS) as OfferStatus[]).map((s) => (
              <option key={s} value={s}>
                {OFFER_STATUS_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={filter.partner ?? ""} onChange={(e) => apply({ partner: e.target.value || undefined })} className="w-48" aria-label="Đối tác">
            <option value="">Tất cả đối tác</option>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Card className="overflow-hidden p-0">
          {offers.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">Không có ưu đãi nào.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Ưu đãi</th>
                    <th className="px-3 py-2.5 font-medium">Mã / hạn</th>
                    <th className="px-3 py-2.5 text-right font-medium">Lượt bấm</th>
                    <th className="px-3 py-2.5 font-medium">Đơn ghi nhận</th>
                    <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                    <th className="px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {offers.map((o) => (
                    <tr key={o.id} className="align-top hover:bg-muted/30" data-offer={o.title}>
                      <td className="max-w-sm px-3 py-3">
                        <p className="text-xs text-muted-foreground">{o.partnerName}</p>
                        <p className="font-medium">{o.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {[o.discountText, `HH ${o.commissionRate ?? defaultRate}%`].filter(Boolean).join(" · ")}
                        </p>
                        <a href={o.url} target="_blank" rel="noopener nofollow" className="line-clamp-1 text-xs text-primary hover:underline">
                          {o.url}
                        </a>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {o.couponCode ? <code className="rounded bg-muted px-1.5 py-0.5">{o.couponCode}</code> : "—"}
                        <p className="text-xs text-muted-foreground">
                          {o.validFrom || o.validTo ? `${formatDate(o.validFrom) || "…"} → ${formatDate(o.validTo) || "…"}` : "Không hạn"}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {o.clicks.total}
                        <p className="text-xs text-muted-foreground">30 ngày: {o.clicks.last30}</p>
                        {o.referrers.length > 0 && (
                          <p className="text-xs text-violet-700" title={o.referrers.map((r) => `${r.name} (${r.code}): ${r.n}`).join("\n")}>
                            Qua thành viên: {o.referrers.reduce((s, r) => s + r.n, 0)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {o.orders.n > 0 ? (
                          <>
                            {o.orders.n} đơn
                            <p className="text-xs text-muted-foreground">{formatVnd(Number(o.orders.sum))}</p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", OFFER_STATUS_COLORS[o.status])}>
                          {OFFER_STATUS_LABELS[o.status]}
                        </span>
                        {o.status === "rejected" && o.rejectReason && <p className="mt-1 max-w-40 text-xs text-red-700">{o.rejectReason}</p>}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        {o.status !== "approved" && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => setOfferStatus(o.id, "approved"))}>
                            <Check /> Duyệt
                          </Button>
                        )}
                        {o.status === "pending" && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Từ chối"
                            className="text-red-600"
                            disabled={busy}
                            onClick={() => {
                              const reason = prompt("Lý do từ chối (đối tác sẽ thấy):");
                              if (reason) run(() => setOfferStatus(o.id, "rejected", reason));
                            }}
                          >
                            <X />
                          </Button>
                        )}
                        {o.status === "approved" && (
                          <Button size="icon-sm" variant="ghost" aria-label="Ẩn" disabled={busy} onClick={() => run(() => setOfferStatus(o.id, "hidden"))}>
                            <EyeOff />
                          </Button>
                        )}
                        <Button size="icon-sm" variant="ghost" aria-label="Ghi nhận đơn" onClick={() => setOrder(o)}>
                          <Receipt />
                        </Button>
                        <Button size="icon-sm" variant="ghost" aria-label="Sửa ưu đãi" onClick={() => setEditOffer(o)}>
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Xoá ưu đãi"
                          className="text-red-600"
                          disabled={busy}
                          onClick={() => confirm(`Xoá ưu đãi "${o.title}"?`) && run(() => deleteOffer(o.id))}
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>

      {editPartner && (
        <PartnerDialog
          initial={editPartner === "new" ? null : editPartner}
          partnerMembers={partnerMembers}
          onClose={() => setEditPartner(null)}
        />
      )}
      {editOffer && <OfferDialog initial={editOffer} partners={partners} defaultRate={defaultRate} onClose={() => setEditOffer(null)} />}
      {order && <OrderDialog offer={order} defaultRate={defaultRate} onClose={() => setOrder(null)} />}
    </div>
  );
}

function PartnerDialog({ initial, partnerMembers, onClose }: { initial: AdminPartner | null; partnerMembers: PartnerMember[]; onClose: () => void }) {
  const { busy, run } = useRun();
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [v, setV] = useState({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    logoId: initial?.logoId ?? "",
    description: initial?.description ?? "",
    website: initial?.website ?? "",
    memberId: initial?.memberId ?? "",
    status: initial?.status ?? ("active" as const),
    sortOrder: String(initial?.sortOrder ?? 0),
    note: initial?.note ?? "",
  });
  const members = initial?.memberId && !partnerMembers.some((m) => m.id === initial.memberId)
    ? [{ id: initial.memberId, name: initial.memberName ?? "", phone: initial.memberPhone ?? "", status: "" }, ...partnerMembers]
    : partnerMembers;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Sửa đối tác ${initial.name}` : "Thêm đối tác"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="pt-name">Tên đối tác</Label>
            <Input
              id="pt-name"
              value={v.name}
              onChange={(e) => setV({ ...v, name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pt-slug">Đường dẫn: /doi-tac/{v.slug || "…"}</Label>
            <Input
              id="pt-slug"
              value={v.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setV({ ...v, slug: e.target.value });
              }}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Logo</Label>
            <ImagePicker value={v.logoId} onChange={(logoId) => setV({ ...v, logoId })} label="Tải logo" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pt-web">Website</Label>
            <Input id="pt-web" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} placeholder="https://" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pt-desc">Giới thiệu (hiện trên website)</Label>
            <Textarea id="pt-desc" rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pt-member">Tài khoản đối tác (thành viên loại Đối tác)</Label>
            <NativeSelect id="pt-member" value={v.memberId} onChange={(e) => setV({ ...v, memberId: e.target.value })}>
              <option value="">— Không gắn —</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.phone}
                  {m.status && m.status !== "active" ? " (chưa duyệt / bị khoá)" : ""}
                </option>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">Gắn tài khoản để đối tác tự gửi ưu đãi và xem lượt bấm ở trang thành viên.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pt-status">Trạng thái</Label>
              <NativeSelect id="pt-status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as "active" })}>
                <option value="active">Đang hiện</option>
                <option value="hidden">Đang ẩn</option>
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pt-sort">Thứ tự (nhỏ hiện trước)</Label>
              <Input id="pt-sort" type="number" value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pt-note">Ghi chú nội bộ (thoả thuận, liên hệ…)</Label>
            <Textarea id="pt-note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </div>
        </div>
        <DialogFooter className="sm:justify-between">
          {initial ? (
            <Button
              variant="ghost"
              className="text-red-600"
              disabled={busy}
              onClick={() => confirm(`Xoá đối tác ${initial.name} và mọi ưu đãi của đối tác?`) && run(() => deletePartner(initial.id), onClose)}
            >
              <Trash2 /> Xoá
            </Button>
          ) : (
            <span />
          )}
          <Button disabled={busy} onClick={() => run(() => savePartner({ id: initial?.id, ...v, sortOrder: Number(v.sortOrder) || 0 }), onClose)}>
            {busy && <Loader2 className="animate-spin" />} {initial ? "Lưu" : "Tạo đối tác"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OfferDialog({
  initial,
  partners,
  defaultRate,
  onClose,
}: {
  initial: AdminOffer | { partnerId: string };
  partners: AdminPartner[];
  defaultRate: number;
  onClose: () => void;
}) {
  const { busy, run } = useRun();
  const o = "id" in initial ? initial : null;
  const [v, setV] = useState({
    partnerId: initial.partnerId,
    title: o?.title ?? "",
    description: o?.description ?? "",
    imageId: o?.imageId ?? "",
    url: o?.url ?? "",
    couponCode: o?.couponCode ?? "",
    discountText: o?.discountText ?? "",
    validFrom: o?.validFrom ?? "",
    validTo: o?.validTo ?? "",
    refParam: o?.refParam ?? "",
    commissionRate: o?.commissionRate != null ? String(o.commissionRate) : "",
    status: o?.status ?? ("approved" as OfferStatus),
    sortOrder: String(o?.sortOrder ?? 0),
  });
  const set = (patch: Partial<typeof v>) => setV({ ...v, ...patch });
  return (
    <Dialog open onOpenChange={(x) => !x && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{o ? "Sửa ưu đãi" : "Thêm ưu đãi"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="of-partner">Đối tác</Label>
            <NativeSelect id="of-partner" value={v.partnerId} onChange={(e) => set({ partnerId: e.target.value })}>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="of-title">Tên ưu đãi</Label>
            <Input id="of-title" value={v.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-discount">Mức ưu đãi</Label>
            <Input id="of-discount" value={v.discountText} onChange={(e) => set({ discountText: e.target.value })} placeholder="Giảm 10%" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-coupon">Mã coupon</Label>
            <Input id="of-coupon" value={v.couponCode} onChange={(e) => set({ couponCode: e.target.value.toUpperCase() })} />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="of-url">Link trang đối tác</Label>
            <Input id="of-url" value={v.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://" />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="of-desc">Mô tả</Label>
            <Textarea id="of-desc" rows={3} value={v.description} onChange={(e) => set({ description: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-from">Bắt đầu</Label>
            <Input id="of-from" type="date" value={v.validFrom} onChange={(e) => set({ validFrom: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-to">Kết thúc</Label>
            <Input id="of-to" type="date" value={v.validTo} onChange={(e) => set({ validTo: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-rate">% hoa hồng thành viên (trống = {defaultRate}%)</Label>
            <Input id="of-rate" type="number" min={0} max={100} step={0.5} value={v.commissionRate} onChange={(e) => set({ commissionRate: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-param">Gắn mã thành viên vào link (tên tham số)</Label>
            <Input id="of-param" value={v.refParam} onChange={(e) => set({ refParam: e.target.value })} placeholder="ref (trống = không gắn)" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-status">Trạng thái</Label>
            <NativeSelect id="of-status" value={v.status} onChange={(e) => set({ status: e.target.value as OfferStatus })}>
              {(Object.keys(OFFER_STATUS_LABELS) as OfferStatus[]).map((s) => (
                <option key={s} value={s}>
                  {OFFER_STATUS_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="of-sort">Thứ tự</Label>
            <Input id="of-sort" type="number" value={v.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })} />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label>Ảnh</Label>
            <ImagePicker value={v.imageId} onChange={(imageId) => set({ imageId })} label="Tải ảnh" />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={busy}
            onClick={() =>
              run(
                () =>
                  saveOffer({
                    id: o?.id,
                    ...v,
                    commissionRate: v.commissionRate === "" ? null : Number(v.commissionRate),
                    sortOrder: Number(v.sortOrder) || 0,
                  }),
                onClose,
              )
            }
          >
            {busy && <Loader2 className="animate-spin" />} {o ? "Lưu" : "Tạo ưu đãi"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OrderDialog({ offer, defaultRate, onClose }: { offer: AdminOffer; defaultRate: number; onClose: () => void }) {
  const { busy, run } = useRun();
  const [v, setV] = useState({ refCode: offer.referrers[0]?.code ?? "", customerName: "", customerPhone: "", orderValue: "", note: "" });
  const rate = offer.commissionRate ?? defaultRate;
  return (
    <Dialog open onOpenChange={(x) => !x && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ghi nhận đơn qua ưu đãi</DialogTitle>
          <DialogDescription>
            {offer.partnerName}: {offer.title}. Tạo phiếu khách Thành công và hoa hồng chờ duyệt {rate}% cho thành viên giới thiệu.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="od-ref">Mã thành viên giới thiệu</Label>
            <Input id="od-ref" value={v.refCode} onChange={(e) => setV({ ...v, refCode: e.target.value.toUpperCase() })} />
            {offer.referrers.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {offer.referrers.slice(0, 8).map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => setV({ ...v, refCode: r.code })}
                    className={cn("rounded-full border px-2 py-0.5 text-xs hover:bg-muted", v.refCode === r.code && "border-primary text-primary")}
                  >
                    {r.name} ({r.code}) · {r.n} lượt bấm
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="od-name">Tên khách</Label>
              <Input id="od-name" value={v.customerName} onChange={(e) => setV({ ...v, customerName: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="od-phone">SĐT khách</Label>
              <Input id="od-phone" value={v.customerPhone} onChange={(e) => setV({ ...v, customerPhone: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="od-value">Giá trị đơn (đ)</Label>
            <Input id="od-value" inputMode="numeric" value={v.orderValue} onChange={(e) => setV({ ...v, orderValue: moneyInput(money(e.target.value)) })} />
            {money(v.orderValue) > 0 && (
              <p className="text-xs text-muted-foreground">Hoa hồng: {formatVnd(commissionAmount(money(v.orderValue), rate))}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="od-note">Ghi chú (mã đơn bên đối tác…)</Label>
            <Input id="od-note" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={busy}
            onClick={() => run(() => recordPartnerOrder({ offerId: offer.id, ...v, orderValue: money(v.orderValue) }), onClose)}
          >
            {busy && <Loader2 className="animate-spin" />} Ghi nhận
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
