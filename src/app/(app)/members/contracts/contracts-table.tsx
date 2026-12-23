"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarClock, Check, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ContractCycle, ContractStatus } from "@/db/schema";
import type { ContractFilter, ContractRow, MemberOption, PaymentView } from "@/lib/member-services";
import {
  CONTRACT_CYCLE_LABELS,
  CONTRACT_STATUS_COLORS,
  CONTRACT_STATUS_LABELS,
  buildSchedule,
  daysUntil,
  formatDate,
  todayVn,
} from "@/lib/member-services-shared";
import { MEMBER_TYPE_LABELS, formatVnd } from "@/lib/members-shared";
import type { ActionResult } from "../actions";
import { deleteContract, deletePayment, rebuildSchedule, saveContract, savePayment, setPaymentPaid } from "../service-actions";

type Catalog = { services: { id: string; title: string }[]; products: { id: string; title: string }[] };
type Counts = { active: number; pending: number; expiring: number; overdue: number };

const TILES: { key: ContractFilter["status"]; label: string; count: keyof Counts; tone?: string }[] = [
  { key: "active", label: "Đang hiệu lực", count: "active" },
  { key: "pending", label: "Chờ ký / bắt đầu", count: "pending" },
  { key: "expiring", label: "Hết hạn trong 30 ngày", count: "expiring", tone: "text-amber-700" },
  { key: "overdue", label: "Có kỳ quá hạn", count: "overdue", tone: "text-red-700" },
];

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

export function ContractsTable({
  rows,
  filter,
  counts,
  members,
  catalog,
}: {
  rows: ContractRow[];
  filter: ContractFilter;
  counts: Counts;
  members: MemberOption[];
  catalog: Catalog;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(filter.q);
  const [editing, setEditing] = useState<ContractRow | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  function apply(patch: Partial<ContractFilter>) {
    const next = { ...filter, ...patch };
    const sp = new URLSearchParams();
    sp.set("status", next.status);
    if (next.q) sp.set("q", next.q);
    router.replace(`${pathname}?${sp}`);
  }
  useEffect(() => {
    if (query === filter.q) return;
    const t = setTimeout(() => apply({ q: query }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi người dùng gõ
  }, [query]);

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TILES.map((t) => (
          <button
            key={t.key}
            onClick={() => apply({ status: filter.status === t.key ? "all" : t.key })}
            className={cn(
              "rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/40",
              filter.status === t.key && "border-primary ring-1 ring-primary",
            )}
          >
            <p className="text-xs text-muted-foreground">{t.label}</p>
            <p className={cn("mt-1 text-xl font-semibold", counts[t.count] > 0 && t.tone)}>{counts[t.count]}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm mã, tên hợp đồng, biển số, thành viên…" className="pl-8" />
        </div>
        <NativeSelect value={filter.status} onChange={(e) => apply({ status: e.target.value as ContractFilter["status"] })} className="w-44" aria-label="Trạng thái">
          <option value="all">Tất cả trạng thái</option>
          {(Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[]).map((s) => (
            <option key={s} value={s}>
              {CONTRACT_STATUS_LABELS[s]}
            </option>
          ))}
          <option value="expiring">Hết hạn trong 30 ngày</option>
          <option value="overdue">Có kỳ quá hạn</option>
        </NativeSelect>
        <Button onClick={() => setEditing("new")} disabled={members.length === 0}>
          <Plus /> Tạo hợp đồng
        </Button>
      </div>
      {members.length === 0 && <p className="text-sm text-muted-foreground">Chưa có thành viên đang hoạt động để tạo hợp đồng.</p>}

      <Card className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Chưa có hợp đồng nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Hợp đồng</th>
                  <th className="px-3 py-2.5 font-medium">Thành viên</th>
                  <th className="px-3 py-2.5 font-medium">Thời hạn</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá</th>
                  <th className="px-3 py-2.5 font-medium">Thanh toán</th>
                  <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                  <th className="px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => {
                  const left = r.endDate && r.status === "active" ? daysUntil(r.endDate) : null;
                  return (
                    <ContractRowView
                      key={r.id}
                      r={r}
                      left={left}
                      open={openId === r.id}
                      onToggle={() => setOpenId(openId === r.id ? null : r.id)}
                      onEdit={() => setEditing(r)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && (
        <ContractDialog
          initial={editing === "new" ? null : editing}
          members={members}
          catalog={catalog}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function ContractRowView({
  r,
  left,
  open,
  onToggle,
  onEdit,
}: {
  r: ContractRow;
  left: number | null;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const { busy, run } = useRun();
  return (
    <>
      <tr className={cn("align-top hover:bg-muted/30", open && "bg-muted/20")}>
        <td className="max-w-xs px-3 py-3">
          <button onClick={onToggle} className="text-left">
            <p className="font-medium hover:underline">{r.title}</p>
            <p className="text-xs text-muted-foreground">
              {r.code}
              {(r.product ?? r.service) && ` · ${r.product ?? r.service}`}
              {r.vehicle && ` · ${r.vehicle}`}
            </p>
          </button>
        </td>
        <td className="px-3 py-3">
          <p>{r.memberName}</p>
          <p className="text-xs text-muted-foreground">
            {r.memberPhone} · {r.memberCode}
          </p>
        </td>
        <td className="px-3 py-3 whitespace-nowrap">
          {formatDate(r.startDate)} → {r.endDate ? formatDate(r.endDate) : "không hạn"}
          {left !== null && left <= 30 && (
            <p className={cn("text-xs", left < 0 ? "text-red-600" : "text-amber-700")}>
              {left < 0 ? `Quá hạn ${-left} ngày` : `Còn ${left} ngày`}
            </p>
          )}
        </td>
        <td className="px-3 py-3 text-right whitespace-nowrap">
          {formatVnd(r.amount)}
          <p className="text-xs text-muted-foreground">{r.cycle === "monthly" ? "/tháng" : "một lần"}</p>
        </td>
        <td className="px-3 py-3 whitespace-nowrap">
          <button onClick={onToggle} className="text-left">
            <p>
              Đã trả {r.payments.filter((p) => p.paidAt).length}/{r.payments.length} kỳ
            </p>
            {r.overdue > 0 ? (
              <p className="text-xs font-medium text-red-600">{r.overdue} kỳ quá hạn</p>
            ) : r.nextDue ? (
              <p className="text-xs text-muted-foreground">Kỳ tới {formatDate(r.nextDue.dueDate)}</p>
            ) : null}
          </button>
        </td>
        <td className="px-3 py-3">
          <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", CONTRACT_STATUS_COLORS[r.status])}>
            {CONTRACT_STATUS_LABELS[r.status]}
          </span>
        </td>
        <td className="px-2 py-2 whitespace-nowrap">
          <Button size="icon-sm" variant="ghost" aria-label="Lịch thanh toán" onClick={onToggle}>
            <CalendarClock />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Sửa" onClick={onEdit}>
            <Pencil />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Xoá"
            className="text-red-600"
            disabled={busy}
            onClick={() => confirm(`Xoá hợp đồng ${r.code} và toàn bộ lịch thanh toán?`) && run(() => deleteContract(r.id))}
          >
            <Trash2 />
          </Button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={7} className="bg-muted/20 px-3 pb-4">
            <Payments contract={r} />
          </td>
        </tr>
      )}
    </>
  );
}

function Payments({ contract }: { contract: ContractRow }) {
  const { busy, run } = useRun();
  const [adding, setAdding] = useState<PaymentView | "new" | null>(null);
  return (
    <div className="rounded-lg border bg-background p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          Lịch thanh toán · đã trả {formatVnd(contract.paidSum)} · còn {formatVnd(contract.unpaidSum)}
        </p>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={() => setAdding("new")}>
            <Plus /> Thêm kỳ
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              confirm("Xoá các kỳ CHƯA trả và lập lại lịch theo giá, ngày bắt đầu / kết thúc hiện tại? Các kỳ đã trả được giữ.") &&
              run(() => rebuildSchedule(contract.id))
            }
          >
            <RefreshCw /> Lập lại lịch
          </Button>
        </div>
      </div>
      {contract.internalNote && <p className="mb-2 text-xs text-muted-foreground">Ghi chú nội bộ: {contract.internalNote}</p>}
      {contract.payments.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted-foreground">Chưa có kỳ thanh toán.</p>
      ) : (
        <table className="w-full text-sm">
          <tbody className="divide-y">
            {contract.payments.map((p) => (
              <tr key={p.id} className={cn(p.overdue && "bg-red-50")}>
                <td className="py-1.5 pr-3">{p.label}</td>
                <td className="py-1.5 pr-3 whitespace-nowrap">Hạn {formatDate(p.dueDate)}</td>
                <td className="py-1.5 pr-3 text-right whitespace-nowrap">{formatVnd(p.amount)}</td>
                <td className="py-1.5 pr-3 whitespace-nowrap">
                  {p.paidAt ? (
                    <span className="text-emerald-700">✓ Đã trả {new Date(p.paidAt).toLocaleDateString("vi-VN")}</span>
                  ) : p.overdue ? (
                    <span className="font-medium text-red-700">Quá hạn</span>
                  ) : (
                    <span className="text-muted-foreground">Chưa trả</span>
                  )}
                  {p.note && <span className="ml-2 text-xs text-muted-foreground">{p.note}</span>}
                </td>
                <td className="py-1 text-right whitespace-nowrap">
                  {p.paidAt ? (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => setPaymentPaid(p.id, false))}>
                      <Undo2 /> Bỏ đã trả
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => setPaymentPaid(p.id, true))}>
                      <Check /> Đã trả
                    </Button>
                  )}
                  <Button size="icon-sm" variant="ghost" aria-label="Sửa kỳ" onClick={() => setAdding(p)}>
                    <Pencil />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Xoá kỳ"
                    className="text-red-600"
                    disabled={busy}
                    onClick={() => confirm(`Xoá ${p.label}?`) && run(() => deletePayment(p.id))}
                  >
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {busy && <Loader2 className="mt-2 size-4 animate-spin" />}
      {adding && <PaymentDialog contract={contract} initial={adding === "new" ? null : adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

function PaymentDialog({ contract, initial, onClose }: { contract: ContractRow; initial: PaymentView | null; onClose: () => void }) {
  const { busy, run } = useRun();
  const [v, setV] = useState({
    label: initial?.label ?? `Kỳ ${contract.payments.length + 1}`,
    dueDate: initial?.dueDate ?? todayVn(),
    amount: moneyInput(initial?.amount ?? contract.amount),
    note: initial?.note ?? "",
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? "Sửa kỳ thanh toán" : "Thêm kỳ thanh toán"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="pm-label">Tên kỳ</Label>
            <Input id="pm-label" value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pm-due">Hạn trả</Label>
              <Input id="pm-due" type="date" value={v.dueDate} onChange={(e) => setV({ ...v, dueDate: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pm-amount">Số tiền (đ)</Label>
              <Input id="pm-amount" inputMode="numeric" value={v.amount} onChange={(e) => setV({ ...v, amount: moneyInput(money(e.target.value)) })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pm-note">Ghi chú</Label>
            <Input id="pm-note" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder="Mã chuyển khoản, tiền mặt…" />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={busy}
            onClick={() =>
              run(
                () => savePayment({ id: initial?.id, contractId: contract.id, label: v.label, dueDate: v.dueDate, amount: money(v.amount), note: v.note }),
                onClose,
              )
            }
          >
            {busy && <Loader2 className="animate-spin" />} Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ContractDialog({
  initial,
  members,
  catalog,
  onClose,
}: {
  initial: ContractRow | null;
  members: MemberOption[];
  catalog: Catalog;
  onClose: () => void;
}) {
  const { busy, run } = useRun();
  const [v, setV] = useState({
    memberId: initial?.memberId ?? "",
    title: initial?.title ?? "",
    item: initial?.productId ? `p:${initial.productId}` : initial?.serviceId ? `s:${initial.serviceId}` : "",
    vehicle: initial?.vehicle ?? "",
    startDate: initial?.startDate ?? todayVn(),
    endDate: initial?.endDate ?? "",
    amount: moneyInput(initial?.amount ?? 0),
    cycle: (initial?.cycle ?? "monthly") as ContractCycle,
    deposit: moneyInput(initial?.deposit ?? 0),
    status: (initial?.status ?? "active") as ContractStatus,
    note: initial?.note ?? "",
    internalNote: initial?.internalNote ?? "",
    autoSchedule: true,
  });
  const set = (patch: Partial<typeof v>) => setV({ ...v, ...patch });
  // Thành viên đã bị khoá vẫn hiện trong ô chọn khi sửa hợp đồng cũ.
  const opts = initial && !members.some((m) => m.id === initial.memberId)
    ? [{ id: initial.memberId, name: initial.memberName, phone: initial.memberPhone, type: "driver" as const, notify: false }, ...members]
    : members;
  const preview = !initial && v.autoSchedule
    ? buildSchedule({ startDate: v.startDate, endDate: v.endDate || null, amount: money(v.amount), cycle: v.cycle })
    : [];

  function save() {
    run(
      () =>
        saveContract({
          id: initial?.id,
          memberId: v.memberId,
          title: v.title,
          serviceId: v.item.startsWith("s:") ? v.item.slice(2) : "",
          productId: v.item.startsWith("p:") ? v.item.slice(2) : "",
          vehicle: v.vehicle,
          startDate: v.startDate,
          endDate: v.endDate,
          amount: money(v.amount),
          cycle: v.cycle,
          deposit: money(v.deposit),
          status: v.status,
          note: v.note,
          internalNote: v.internalNote,
          autoSchedule: v.autoSchedule,
        }),
      onClose,
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Sửa hợp đồng ${initial.code}` : "Tạo hợp đồng"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="ct-member">Thành viên</Label>
            <NativeSelect id="ct-member" value={v.memberId} onChange={(e) => set({ memberId: e.target.value })} disabled={!!initial}>
              <option value="">— Chọn thành viên —</option>
              {opts.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.phone} · {MEMBER_TYPE_LABELS[m.type]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="ct-title">Tên hợp đồng</Label>
            <Input id="ct-title" value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="Thuê xe VinFast VF5 – ca 24h" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-item">Dịch vụ / sản phẩm</Label>
            <NativeSelect id="ct-item" value={v.item} onChange={(e) => set({ item: e.target.value })}>
              <option value="">— Không chọn —</option>
              <optgroup label="Dịch vụ">
                {catalog.services.map((s) => (
                  <option key={s.id} value={`s:${s.id}`}>
                    {s.title}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Sản phẩm">
                {catalog.products.map((p) => (
                  <option key={p.id} value={`p:${p.id}`}>
                    {p.title}
                  </option>
                ))}
              </optgroup>
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-vehicle">Xe / biển số</Label>
            <Input id="ct-vehicle" value={v.vehicle} onChange={(e) => set({ vehicle: e.target.value })} placeholder="51K-123.45" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-start">Ngày bắt đầu</Label>
            <Input id="ct-start" type="date" value={v.startDate} onChange={(e) => set({ startDate: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-end">Ngày kết thúc (trống = không hạn)</Label>
            <Input id="ct-end" type="date" value={v.endDate} onChange={(e) => set({ endDate: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-cycle">Cách trả</Label>
            <NativeSelect id="ct-cycle" value={v.cycle} onChange={(e) => set({ cycle: e.target.value as ContractCycle })}>
              {(Object.keys(CONTRACT_CYCLE_LABELS) as ContractCycle[]).map((c) => (
                <option key={c} value={c}>
                  {CONTRACT_CYCLE_LABELS[c]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-amount">{v.cycle === "monthly" ? "Giá mỗi tháng (đ)" : "Tổng tiền (đ)"}</Label>
            <Input id="ct-amount" inputMode="numeric" value={v.amount} onChange={(e) => set({ amount: moneyInput(money(e.target.value)) })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-deposit">Tiền cọc (đ)</Label>
            <Input id="ct-deposit" inputMode="numeric" value={v.deposit} onChange={(e) => set({ deposit: moneyInput(money(e.target.value)) })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-status">Trạng thái</Label>
            <NativeSelect id="ct-status" value={v.status} onChange={(e) => set({ status: e.target.value as ContractStatus })}>
              {(Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[]).map((s) => (
                <option key={s} value={s}>
                  {CONTRACT_STATUS_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="ct-note">Ghi chú cho thành viên</Label>
            <Textarea id="ct-note" rows={2} value={v.note} onChange={(e) => set({ note: e.target.value })} placeholder="Thành viên đọc được" />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="ct-internal">Ghi chú nội bộ</Label>
            <Textarea id="ct-internal" rows={2} value={v.internalNote} onChange={(e) => set({ internalNote: e.target.value })} placeholder="Thành viên không thấy" />
          </div>
          {!initial && (
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="mt-0.5" checked={v.autoSchedule} onChange={(e) => set({ autoSchedule: e.target.checked })} />
              <span>
                Tự lập lịch thanh toán
                <span className="block text-xs text-muted-foreground">
                  {preview.length
                    ? `${preview.length} kỳ, từ ${formatDate(preview[0]!.dueDate)} đến ${formatDate(preview.at(-1)!.dueDate)}${!v.endDate && v.cycle === "monthly" ? " (không hạn: lập trước 12 tháng)" : ""}`
                    : "Nhập giá để lập lịch"}
                </span>
              </span>
            </label>
          )}
        </div>
        <DialogFooter>
          <Button disabled={busy} onClick={save}>
            {busy && <Loader2 className="animate-spin" />} {initial ? "Lưu" : "Tạo hợp đồng"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
