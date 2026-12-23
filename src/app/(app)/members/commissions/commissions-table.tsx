"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BadgeCheck, Banknote, Download, HandCoins, Loader2, Pencil, Search, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CommissionStatus } from "@/db/schema";
import type { CommissionFilter, CommissionRow } from "@/lib/members-admin";
import {
  COMMISSION_STATUS_COLORS,
  COMMISSION_STATUS_LABELS,
  MEMBER_TYPE_LABELS,
  commissionAmount,
  formatVnd,
} from "@/lib/members-shared";
import { setCommissionStatus, updateCommission } from "../actions";

const STATUSES: CommissionStatus[] = ["pending", "approved", "paid", "cancelled"];

function date(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "";
}

export function CommissionsTable({
  rows,
  filter,
  totals,
}: {
  rows: CommissionRow[];
  filter: CommissionFilter;
  totals: Partial<Record<string, { n: number; sum: number }>>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(filter.q);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<CommissionRow | null>(null);
  const [busy, start] = useTransition();

  function apply(patch: Partial<CommissionFilter>) {
    const next = { ...filter, ...patch };
    const sp = new URLSearchParams();
    sp.set("status", next.status);
    if (next.q) sp.set("q", next.q);
    setSelected(new Set());
    router.replace(`${pathname}?${sp}`);
  }

  useEffect(() => {
    if (query === filter.q) return;
    const t = setTimeout(() => apply({ q: query }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi người dùng gõ
  }, [query]);

  const picked = rows.filter((r) => selected.has(r.id));
  const pickedSum = picked.reduce((s, r) => s + r.amount, 0);

  function bulk(status: CommissionStatus, ask: string) {
    let ref = "";
    if (status === "paid") {
      const v = prompt(`${ask}\nNhập mã chuyển khoản / tên đợt chi (không bắt buộc):`, `Đợt ${new Date().toLocaleDateString("vi-VN")}`);
      if (v === null) return;
      ref = v;
    } else if (!confirm(ask)) return;
    start(async () => {
      const r = await setCommissionStatus([...selected], status, ref);
      if (r.ok) {
        toast.success(r.message);
        setSelected(new Set());
      } else toast.error(r.error);
      router.refresh();
    });
  }

  const exportSp = new URLSearchParams({ status: filter.status, q: filter.q });

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => apply({ status: filter.status === s ? "all" : s })}
            className={cn(
              "rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/40",
              filter.status === s && "border-primary ring-1 ring-primary",
            )}
          >
            <p className="text-xs text-muted-foreground">
              {COMMISSION_STATUS_LABELS[s]} · {totals[s]?.n ?? 0} khoản
            </p>
            <p className="mt-1 text-xl font-semibold">{formatVnd(totals[s]?.sum ?? 0)}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm thành viên, mã, nội dung…" className="pl-8" />
        </div>
        <Button variant="outline" nativeButton={false} render={<a href={`/api/members/commissions/export?${exportSp}`} />}>
          <Download /> Xuất chi tiết
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<a href={`/api/members/commissions/export?${new URLSearchParams({ status: "approved", group: "member" })}`} />}
        >
          <Banknote /> Danh sách chuyển khoản (đã duyệt)
        </Button>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-background p-2 shadow-sm">
          <span className="px-2 text-sm">
            Đã chọn <b>{selected.size}</b> khoản · {formatVnd(pickedSum)}
          </span>
          <Button size="sm" disabled={busy} onClick={() => bulk("approved", `Duyệt ${selected.size} khoản hoa hồng?`)}>
            <BadgeCheck /> Duyệt
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("paid", `Đánh dấu đã chi trả ${selected.size} khoản (${formatVnd(pickedSum)})?`)}>
            <HandCoins /> Đã chi trả
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => bulk("pending", `Đưa ${selected.size} khoản về Chờ duyệt?`)}>
            <Undo2 /> Về chờ duyệt
          </Button>
          <Button size="sm" variant="ghost" className="text-red-600" disabled={busy} onClick={() => bulk("cancelled", `Huỷ ${selected.size} khoản hoa hồng?`)}>
            <X /> Huỷ
          </Button>
          {busy && <Loader2 className="size-4 animate-spin" />}
        </div>
      )}

      <Card className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            Không có khoản hoa hồng nào{filter.status !== "all" ? ` ở trạng thái “${COMMISSION_STATUS_LABELS[filter.status]}”` : ""}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="w-8 px-3 py-2.5">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả"
                      checked={selected.size === rows.length}
                      onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())}
                    />
                  </th>
                  <th className="px-3 py-2.5 font-medium">Thành viên</th>
                  <th className="px-3 py-2.5 font-medium">Nội dung</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá trị đơn</th>
                  <th className="px-3 py-2.5 text-right font-medium">%</th>
                  <th className="px-3 py-2.5 text-right font-medium">Hoa hồng</th>
                  <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                  <th className="px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className={cn("align-top hover:bg-muted/30", selected.has(r.id) && "bg-primary/5")}>
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label="Chọn"
                        checked={selected.has(r.id)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(r.id);
                          else next.delete(r.id);
                          setSelected(next);
                        }}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium">{r.memberName}</p>
                      <p className="text-xs text-muted-foreground">
                        {MEMBER_TYPE_LABELS[r.memberType]} · {r.memberCode}
                      </p>
                      {!r.bankAccount && <p className="text-xs text-red-600">Chưa có tài khoản ngân hàng</p>}
                    </td>
                    <td className="max-w-xs px-3 py-3">
                      <p>{r.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {date(r.createdAt)}
                        {r.leadId && (
                          <>
                            {" · "}
                            <Link href={`/leads?source=ref&q=${r.memberCode}`} className="underline underline-offset-2">
                              phiếu khách
                            </Link>
                          </>
                        )}
                      </p>
                      {r.note && <p className="mt-1 rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-900">{r.note}</p>}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">{formatVnd(r.baseAmount)}</td>
                    <td className="px-3 py-3 text-right">{r.rate}%</td>
                    <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">{formatVnd(r.amount)}</td>
                    <td className="px-3 py-3">
                      <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", COMMISSION_STATUS_COLORS[r.status])}>
                        {COMMISSION_STATUS_LABELS[r.status]}
                      </span>
                      {r.paidAt && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {date(r.paidAt)}
                          {r.payoutRef && ` · ${r.payoutRef}`}
                        </p>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {r.status !== "paid" && (
                        <Button variant="ghost" size="icon" aria-label="Sửa % / giá trị" onClick={() => setEditing(r)}>
                          <Pencil />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <EditCommissionDialog key={editing.id} c={editing} onClose={() => setEditing(null)} onSaved={() => router.refresh()} />}
    </div>
  );
}

function EditCommissionDialog({ c, onClose, onSaved }: { c: CommissionRow; onClose: () => void; onSaved: () => void }) {
  const [rate, setRate] = useState(String(c.rate));
  const [base, setBase] = useState(String(c.baseAmount));
  const [note, setNote] = useState(c.note ?? "");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const preview = commissionAmount(Number(base) || 0, Number(rate) || 0);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sửa hoa hồng</DialogTitle>
          <DialogDescription>
            {c.memberName} · {c.title}
          </DialogDescription>
        </DialogHeader>
        <form
          id="edit-commission"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await updateCommission({ id: c.id, rate, baseAmount: base, note });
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
              <Label htmlFor="cm-base">Giá trị đơn (đồng)</Label>
              <Input id="cm-base" inputMode="numeric" value={base} onChange={(e) => setBase(e.target.value.replace(/\D/g, "").slice(0, 12))} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cm-rate">% hoa hồng</Label>
              <Input id="cm-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(",", "."))} />
            </div>
          </div>
          <p className="text-sm">
            Hoa hồng: <b>{formatVnd(preview)}</b>
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="cm-note">Ghi chú (thành viên không thấy)</Label>
            <Input id="cm-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form="edit-commission" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
