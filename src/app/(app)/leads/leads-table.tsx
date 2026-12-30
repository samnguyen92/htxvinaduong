"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Download, Loader2, MessagesSquare, Pencil, Phone, Search, Trash2, UserRoundPlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { LeadFilter, LeadRow } from "@/lib/leads";
import { LEAD_SOURCE_LABELS } from "@/lib/lead-sources";
import { COMMISSION_STATUS_COLORS, COMMISSION_STATUS_LABELS, formatVnd } from "@/lib/members-shared";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import {
  INTENT_COLORS,
  INTENT_LABELS,
  LEAD_STATUS_COLORS,
  LEAD_STATUS_LABELS,
  type Intent,
  type LeadStatus,
} from "@/lib/labels";
import { deleteLead, setLeadStatus, updateLead } from "./actions";

const LEAD_TYPES = ["driver_rent", "owner_join", "company_rent", "other"] as const;

export function LeadsTable({
  rows,
  filter,
  totals,
  isAdmin,
}: {
  rows: LeadRow[];
  filter: LeadFilter;
  totals: Record<LeadStatus, number>;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(filter.q);
  const [editing, setEditing] = useState<LeadRow | null>(null);
  const [busy, start] = useTransition();

  function apply(patch: Partial<LeadFilter>) {
    const next = { ...filter, ...patch };
    const sp = new URLSearchParams();
    if (next.type !== "all") sp.set("type", next.type);
    if (next.source !== "all") sp.set("source", next.source);
    if (next.status !== "all") sp.set("status", next.status);
    if (next.q) sp.set("q", next.q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname);
  }

  useEffect(() => {
    if (query === filter.q) return;
    const t = setTimeout(() => apply({ q: query }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi người dùng gõ
  }, [query]);

  const exportSp = new URLSearchParams({ type: filter.type, source: filter.source, status: filter.status, q: filter.q });

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((s) => (
          <button
            key={s}
            onClick={() => apply({ status: filter.status === s ? "all" : s })}
            className={cn(
              "rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/40",
              filter.status === s && "border-primary ring-1 ring-primary",
            )}
          >
            <p className="text-xs text-muted-foreground">{LEAD_STATUS_LABELS[s]}</p>
            <p className="mt-1 text-2xl font-semibold">{totals[s]}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm tên, số điện thoại, ghi chú, mã giới thiệu…" className="pl-8" />
        </div>
        <NativeSelect aria-label="Nhóm khách" value={filter.type} onChange={(e) => apply({ type: e.target.value as LeadFilter["type"] })} className="w-auto">
          <option value="all">Mọi nhóm khách</option>
          {LEAD_TYPES.map((t) => (
            <option key={t} value={t}>
              {INTENT_LABELS[t]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Nguồn" value={filter.source} onChange={(e) => apply({ source: e.target.value as LeadFilter["source"] })} className="w-auto">
          <option value="all">Mọi nguồn</option>
          <option value="web">{LEAD_SOURCE_LABELS.web}</option>
          <option value="driver">Trang đăng ký tài xế</option>
          <option value="chat">{LEAD_SOURCE_LABELS.chat}</option>
          <option value="ref">{LEAD_SOURCE_LABELS.ref}</option>
        </NativeSelect>
        <Button variant="outline" nativeButton={false} render={<a href={`/api/leads/export?${exportSp}`} />}>
          <Download /> Xuất Excel (CSV)
        </Button>
      </div>

      <Card className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center text-sm text-muted-foreground">
            <UserRoundPlus className="size-8 opacity-40" />
            {filter.q || filter.type !== "all" || filter.status !== "all" || filter.source !== "all"
              ? "Không có khách nào khớp bộ lọc"
              : "Chưa có khách tiềm năng. Bot sẽ tự tạo khi khách nêu nhu cầu thuê xe, gia nhập HTX hoặc để lại số điện thoại."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Khách</th>
                  <th className="px-4 py-2.5 font-medium">Nhóm</th>
                  <th className="px-4 py-2.5 font-medium">Nhu cầu</th>
                  <th className="px-4 py-2.5 font-medium">Trạng thái</th>
                  <th className="px-4 py-2.5 font-medium">Ngày</th>
                  <th className="px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="align-top hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.name || "Chưa có tên"}</p>
                      {r.phone ? (
                        <a href={`tel:${r.phone}`} className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary">
                          <Phone className="size-3" /> {r.phone}
                        </a>
                      ) : (
                        <p className="mt-0.5 text-xs text-muted-foreground">Chưa có SĐT</p>
                      )}
                      {r.channelType && <p className="mt-0.5 text-[11px] text-muted-foreground">{CHANNEL_LABELS[r.channelType]}</p>}
                      {r.data["Nguồn"] === LEAD_SOURCE_LABELS.web && (
                        <p className="mt-1 inline-block rounded bg-sky-600/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-700">
                          Form website
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", INTENT_COLORS[r.type as Intent])}>
                        {INTENT_LABELS[r.type as Intent]}
                      </span>
                    </td>
                    <td className="max-w-md px-4 py-3 text-xs">
                      <ul className="space-y-0.5">
                        {Object.entries(r.data).map(([k, v]) => (
                          <li key={k}>
                            <span className="text-muted-foreground">{k}:</span> {String(v)}
                          </li>
                        ))}
                      </ul>
                      {r.note && <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-amber-900">Ghi chú: {r.note}</p>}
                      {r.referrerCode && (
                        <div className="mt-1.5 rounded bg-violet-50 px-2 py-1 text-violet-900">
                          🤝 Giới thiệu: <b>{r.referrerName}</b> ({r.referrerCode})
                          {r.orderValue != null && <> · Đơn {formatVnd(r.orderValue)}</>}
                          {r.commissionAmount != null && r.commissionStatus && (
                            <>
                              {" "}
                              · Hoa hồng {formatVnd(r.commissionAmount)}{" "}
                              <span className={cn("rounded px-1 py-0.5 text-[11px]", COMMISSION_STATUS_COLORS[r.commissionStatus])}>
                                {COMMISSION_STATUS_LABELS[r.commissionStatus]}
                              </span>
                            </>
                          )}
                          {r.status === "won" && r.orderValue == null && (
                            <p className="font-medium text-red-700">Chưa nhập giá trị đơn: bấm ✎ để tính hoa hồng.</p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <NativeSelect
                        aria-label="Trạng thái"
                        value={r.status}
                        disabled={busy}
                        className={cn("h-7 w-auto border-0 text-xs font-medium", LEAD_STATUS_COLORS[r.status as LeadStatus])}
                        onChange={(e) => {
                          const v = e.target.value;
                          // Khách có người giới thiệu chốt thành công: cần giá trị đơn để tính hoa hồng.
                          if (v === "won" && r.referrerCode && r.orderValue == null) {
                            toast.info("Nhập giá trị đơn để tính hoa hồng cho người giới thiệu");
                            setEditing({ ...r, status: "won" });
                            return;
                          }
                          start(async () => {
                            const res = await setLeadStatus(r.id, v);
                            if (!res.ok) toast.error(res.error);
                            router.refresh();
                          });
                        }}
                      >
                        {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((s) => (
                          <option key={s} value={s}>
                            {LEAD_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </NativeSelect>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-muted-foreground">
                      {new Date(r.createdAt).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end gap-0.5">
                        {r.conversationId && (
                          <Button variant="ghost" size="icon" aria-label="Xem hội thoại" nativeButton={false} render={<Link href={`/inbox?c=${r.conversationId}`} />}>
                            <MessagesSquare />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" aria-label="Sửa" onClick={() => setEditing(r)}>
                          <Pencil />
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Xoá"
                            className="text-muted-foreground hover:text-red-600"
                            onClick={() => {
                              if (!confirm(`Xoá khách tiềm năng “${r.name || r.phone || "chưa có tên"}”?`)) return;
                              start(async () => {
                                const res = await deleteLead(r.id);
                                if (res.ok) toast.success(res.message);
                                else toast.error(res.error);
                                router.refresh();
                              });
                            }}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <EditLeadDialog key={editing.id} lead={editing} onClose={() => setEditing(null)} onSaved={() => router.refresh()} />}
    </div>
  );
}

function EditLeadDialog({ lead, onClose, onSaved }: { lead: LeadRow; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({
    type: (lead.type === "unknown" ? "other" : lead.type) as (typeof LEAD_TYPES)[number],
    status: lead.status,
    name: lead.name ?? "",
    phone: lead.phone ?? "",
    note: lead.note ?? "",
    refCode: lead.referrerCode ?? "",
    orderValue: lead.orderValue != null ? new Intl.NumberFormat("vi-VN").format(lead.orderValue) : "",
  });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sửa khách tiềm năng</DialogTitle>
          <DialogDescription>Cập nhật thông tin sau khi gọi điện hoặc trao đổi với khách.</DialogDescription>
        </DialogHeader>
        <form
          id="edit-lead"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await updateLead({ id: lead.id, ...v });
              if (r.ok) {
                toast.success(r.message);
                onSaved();
                onClose();
              } else setError(r.error);
            });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="ld-name">Họ tên</Label>
              <Input id="ld-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ld-phone">Số điện thoại</Label>
              <Input id="ld-phone" value={v.phone} inputMode="tel" onChange={(e) => setV({ ...v, phone: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ld-type">Nhóm khách</Label>
              <NativeSelect id="ld-type" value={v.type} onChange={(e) => setV({ ...v, type: e.target.value as typeof v.type })}>
                {LEAD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {INTENT_LABELS[t]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ld-status">Trạng thái</Label>
              <NativeSelect id="ld-status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as LeadStatus })}>
                {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {LEAD_STATUS_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className="grid gap-4 rounded-lg border border-violet-200 bg-violet-50/50 p-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="ld-ref">Mã thành viên giới thiệu</Label>
              <Input
                id="ld-ref"
                value={v.refCode}
                maxLength={6}
                placeholder="Không có"
                className="uppercase"
                onChange={(e) => setV({ ...v, refCode: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ld-order">Giá trị đơn (đồng)</Label>
              <Input
                id="ld-order"
                value={v.orderValue}
                inputMode="numeric"
                placeholder="VD: 15.000.000"
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 12);
                  setV({ ...v, orderValue: digits ? new Intl.NumberFormat("vi-VN").format(Number(digits)) : "" });
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Khách gọi điện nói được ai giới thiệu thì nhập mã của thành viên đó. Khi trạng thái là <b>Thành công</b>, hệ thống
              tạo hoa hồng (chờ duyệt) = giá trị đơn × % của dịch vụ / sản phẩm. Thuê xe dài hạn: nhập tiền tháng đầu.
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ld-note">Ghi chú</Label>
            <Textarea id="ld-note" rows={3} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder="Ví dụ: đã gọi, hẹn xem xe thứ 7…" />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form="edit-lead" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
