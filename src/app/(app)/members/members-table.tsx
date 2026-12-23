"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Ban, Check, KeyRound, Loader2, Pencil, Phone, Search, Trash2, Undo2, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { MemberStatus, MemberType } from "@/db/schema";
import type { MemberFilter, MemberRow } from "@/lib/members-admin";
import { MEMBER_STATUS_COLORS, MEMBER_STATUS_LABELS, MEMBER_TYPES, MEMBER_TYPE_LABELS, formatVnd } from "@/lib/members-shared";
import { deleteMember, resetMemberPassword, setMemberStatus, updateMember } from "./actions";

const STATUSES: MemberStatus[] = ["pending", "active", "locked", "rejected"];

function date(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "—";
}

export function MembersTable({
  rows,
  filter,
  counts,
}: {
  rows: MemberRow[];
  filter: MemberFilter;
  counts: Partial<Record<string, number>>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(filter.q);
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const [busy, start] = useTransition();

  function apply(patch: Partial<MemberFilter>) {
    const next = { ...filter, ...patch };
    const sp = new URLSearchParams();
    if (next.status !== "all") sp.set("status", next.status);
    if (next.type !== "all") sp.set("type", next.type);
    if (next.q) sp.set("q", next.q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname);
  }

  useEffect(() => {
    if (query === filter.q) return;
    const t = setTimeout(() => apply({ q: query }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi người dùng gõ
  }, [query]);

  function act(fn: () => Promise<{ ok: boolean; message?: string; error?: string; password?: string }>, phone?: string) {
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.error);
      else if (r.password) {
        // Mật khẩu tạm chỉ hiện một lần.
        prompt(`Mật khẩu tạm của ${phone}. Báo cho thành viên và nhắc đổi sau khi đăng nhập:`, r.password);
      } else toast.success(r.message);
      router.refresh();
    });
  }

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
            <p className="text-xs text-muted-foreground">{MEMBER_STATUS_LABELS[s]}</p>
            <p className={cn("mt-1 text-2xl font-semibold", s === "pending" && (counts[s] ?? 0) > 0 && "text-amber-700")}>
              {counts[s] ?? 0}
            </p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm tên, số điện thoại, mã giới thiệu…" className="pl-8" />
        </div>
        <NativeSelect aria-label="Loại thành viên" value={filter.type} onChange={(e) => apply({ type: e.target.value as MemberFilter["type"] })} className="w-auto">
          <option value="all">Mọi loại thành viên</option>
          {MEMBER_TYPES.map((t) => (
            <option key={t} value={t}>
              {MEMBER_TYPE_LABELS[t]}
            </option>
          ))}
        </NativeSelect>
      </div>

      <Card className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center text-sm text-muted-foreground">
            <UsersRound className="size-8 opacity-40" />
            {filter.q || filter.status !== "all" || filter.type !== "all" ? "Không có thành viên nào khớp bộ lọc" : "Chưa có thành viên đăng ký."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Thành viên</th>
                  <th className="px-4 py-2.5 font-medium">Loại / mã</th>
                  <th className="px-4 py-2.5 font-medium">Giới thiệu</th>
                  <th className="px-4 py-2.5 font-medium">Hoa hồng</th>
                  <th className="px-4 py-2.5 font-medium">Nhận tiền</th>
                  <th className="px-4 py-2.5 font-medium">Trạng thái</th>
                  <th className="px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="align-top hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.name}</p>
                      <a href={`tel:${r.phone}`} className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary">
                        <Phone className="size-3" /> {r.phone}
                      </a>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Đăng ký {date(r.createdAt)}
                        {r.inviterCode && ` · mời bởi ${r.inviterName} (${r.inviterCode})`}
                      </p>
                      {r.note && <p className="mt-1 rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-900">{r.note}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p>{MEMBER_TYPE_LABELS[r.type]}</p>
                      <code className="text-xs text-muted-foreground">{r.refCode}</code>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <a href={`/leads?source=ref&q=${r.refCode}`} className="hover:text-primary hover:underline">
                        {r.referrals} khách · {r.won} thành công
                      </a>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <p>Chưa trả: <b>{formatVnd(r.unpaid)}</b></p>
                      <p className="text-muted-foreground">Đã trả: {formatVnd(r.paid)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {r.bankAccount ? (
                        <>
                          <p>
                            {r.bankName} · {r.bankAccount}
                          </p>
                          <p className="text-muted-foreground">{r.bankHolder}</p>
                        </>
                      ) : (
                        <p className="text-muted-foreground">Chưa khai báo</p>
                      )}
                      <p className="text-muted-foreground">CCCD/MST: {r.idNumber ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", MEMBER_STATUS_COLORS[r.status])}>
                        {MEMBER_STATUS_LABELS[r.status]}
                      </span>
                      {r.status === "pending" && (
                        <div className="mt-2 flex gap-1">
                          <Button size="sm" disabled={busy} onClick={() => act(() => setMemberStatus(r.id, "active"))}>
                            <Check /> Duyệt
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => confirm(`Từ chối ${r.name}?`) && act(() => setMemberStatus(r.id, "rejected"))}
                          >
                            <X /> Từ chối
                          </Button>
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end gap-0.5">
                        <Button variant="ghost" size="icon" aria-label="Sửa" onClick={() => setEditing(r)}>
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Đặt lại mật khẩu"
                          disabled={busy}
                          onClick={() => confirm(`Đặt lại mật khẩu cho ${r.name}?`) && act(() => resetMemberPassword(r.id), r.phone)}
                        >
                          <KeyRound />
                        </Button>
                        {r.status === "active" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Khoá"
                            disabled={busy}
                            onClick={() => confirm(`Khoá tài khoản ${r.name}?`) && act(() => setMemberStatus(r.id, "locked"))}
                          >
                            <Ban />
                          </Button>
                        )}
                        {(r.status === "locked" || r.status === "rejected") && (
                          <Button variant="ghost" size="icon" aria-label="Mở khoá / duyệt lại" disabled={busy} onClick={() => act(() => setMemberStatus(r.id, "active"))}>
                            <Undo2 />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Xoá"
                          className="text-muted-foreground hover:text-red-600"
                          disabled={busy}
                          onClick={() => confirm(`Xoá thành viên ${r.name}? Khách đã giới thiệu sẽ mất người giới thiệu.`) && act(() => deleteMember(r.id))}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <EditMemberDialog key={editing.id} member={editing} onClose={() => setEditing(null)} onSaved={() => router.refresh()} />}
    </div>
  );
}

function EditMemberDialog({ member, onClose, onSaved }: { member: MemberRow; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ name: member.name, type: member.type as MemberType, note: member.note ?? "" });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sửa thành viên</DialogTitle>
          <DialogDescription>
            {member.phone} · mã {member.refCode}. Thông tin ngân hàng do thành viên tự khai trong trang của mình.
          </DialogDescription>
        </DialogHeader>
        <form
          id="edit-member"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await updateMember({ id: member.id, ...v });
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
              <Label htmlFor="mb-name">Họ tên</Label>
              <Input id="mb-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="mb-type">Loại thành viên</Label>
              <NativeSelect id="mb-type" value={v.type} onChange={(e) => setV({ ...v, type: e.target.value as MemberType })}>
                {MEMBER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {MEMBER_TYPE_LABELS[t]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mb-note">Ghi chú nội bộ (thành viên không thấy)</Label>
            <Textarea id="mb-note" rows={3} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" form="edit-member" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
