"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CheckCircle2, Circle, Copy, Loader2, MessageSquareText, Phone, Search, UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { LEAD_STATUS_COLORS, type LeadStatus } from "@/lib/labels";
import type { DriverFilter, DriverSignupRow } from "@/lib/driver-signups";
import { formatDateTime } from "@/lib/member-services-shared";
import { MEMBER_STATUS_LABELS } from "@/lib/members-shared";
import { DRIVER_DETAIL_KEYS, DRIVER_PROGRESS, DRIVER_STATUS_LABELS, type DriverProgressKey } from "@/lib/site/driver-page-shared";
import type { ActionResult } from "../../members/actions";
import { setLeadStatus } from "../actions";
import { createDriverMember, saveDriverNote, setDriverProgress } from "./actions";

const STATUSES = Object.keys(DRIVER_STATUS_LABELS) as LeadStatus[];

export function DriverSignups({
  rows,
  filter,
  counts,
  isAdmin,
  depositLabel,
}: {
  rows: DriverSignupRow[];
  filter: DriverFilter;
  counts: Record<LeadStatus, number>;
  isAdmin: boolean;
  depositLabel: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [busy, start] = useTransition();
  const [query, setQuery] = useState(filter.q);
  const [noteFor, setNoteFor] = useState<DriverSignupRow | null>(null);
  const [password, setPassword] = useState<{ name: string; phone: string; password: string } | null>(null);

  function apply(patch: Partial<DriverFilter>) {
    const next = { ...filter, ...patch };
    const sp = new URLSearchParams();
    if (next.status !== "all") sp.set("status", next.status);
    if (next.q) sp.set("q", next.q);
    router.replace(sp.size ? `${pathname}?${sp}` : pathname);
  }
  useEffect(() => {
    if (query === filter.q) return;
    const t = setTimeout(() => apply({ q: query }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi gõ tìm kiếm
  }, [query]);

  function run(fn: () => Promise<ActionResult>, after?: (r: ActionResult & { ok: true }) => void) {
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (r.message) toast.success(r.message);
        after?.(r);
      } else toast.error(r.error);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={filter.status === "all" ? "default" : "outline"} onClick={() => apply({ status: "all" })}>
          Tất cả ({STATUSES.reduce((s, k) => s + counts[k], 0)})
        </Button>
        {STATUSES.map((s) => (
          <Button key={s} size="sm" variant={filter.status === s ? "default" : "outline"} onClick={() => apply({ status: filter.status === s ? "all" : s })}>
            {DRIVER_STATUS_LABELS[s]} ({counts[s]})
          </Button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm tên, số điện thoại, ghi chú" className="pl-8" aria-label="Tìm kiếm" />
        </div>
      </div>

      {rows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {filter.status !== "all" || filter.q ? "Không có tài xế nào khớp bộ lọc." : "Chưa có tài xế nào đăng ký qua website."}
        </Card>
      ) : (
        <div className="grid gap-3">
          {rows.map((r) => (
            <Card key={r.id} className="gap-3 p-4" data-driver={r.phone ?? ""}>
              <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {r.name ?? "(không tên)"}
                    {r.referrerName && (
                      <span className="ml-2 rounded bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-700">
                        🤝 {r.referrerName} ({r.referrerCode})
                      </span>
                    )}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                    {r.phone && (
                      <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary">
                        <Phone className="size-3.5" /> {r.phone}
                      </a>
                    )}
                    <span>Đăng ký {formatDateTime(r.createdAt)}</span>
                  </p>
                </div>
                <NativeSelect
                  aria-label="Trạng thái"
                  value={r.status}
                  disabled={busy}
                  onChange={(e) => run(() => setLeadStatus(r.id, e.target.value))}
                  className={cn("w-auto font-medium", LEAD_STATUS_COLORS[r.status])}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {DRIVER_STATUS_LABELS[s]}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {DRIVER_DETAIL_KEYS.filter((k) => r.data[k]).map((k) => (
                  <div key={k} className="flex gap-1.5">
                    <dt className="shrink-0 text-muted-foreground">{k}:</dt>
                    <dd className="font-medium">{r.data[k]}</dd>
                  </div>
                ))}
              </dl>
              {r.data["Lời nhắn"] && <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm">💬 {r.data["Lời nhắn"]}</p>}
              {r.note && <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">📝 {r.note}</p>}

              <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                {(Object.keys(DRIVER_PROGRESS) as DriverProgressKey[]).map((k) => {
                  const p = DRIVER_PROGRESS[k];
                  const value = r.data[p.key];
                  const label = k === "deposit" && depositLabel ? `${p.label} ${depositLabel}` : p.label;
                  return (
                    <Button
                      key={k}
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => run(() => setDriverProgress(r.id, k, !value))}
                      className={cn(value && "border-emerald-600/40 bg-emerald-50 text-emerald-800 hover:bg-emerald-100")}
                      title={value ? `${value}. Bấm để bỏ đánh dấu.` : undefined}
                    >
                      {value ? <CheckCircle2 /> : <Circle />} {label}
                      {value && <span className="text-xs font-normal opacity-75">({value.split("·")[1]?.trim()})</span>}
                    </Button>
                  );
                })}
                <Button size="sm" variant="ghost" onClick={() => setNoteFor(r)}>
                  <MessageSquareText /> Ghi chú
                </Button>
                <div className="ml-auto">
                  {r.account ? (
                    <Link
                      href={`/members?q=${encodeURIComponent(r.phone ?? "")}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
                    >
                      <UserCheck className="size-4" /> Đã có tài khoản thành viên ({MEMBER_STATUS_LABELS[r.account.status]})
                    </Link>
                  ) : isAdmin ? (
                    <Button
                      size="sm"
                      disabled={busy || !r.phone}
                      onClick={() => {
                        if (!confirm(`Tạo tài khoản thành viên Tài xế cho ${r.name} (${r.phone})? Phiếu sẽ chuyển sang "Đã nhận vào HTX".`)) return;
                        run(
                          () => createDriverMember(r.id),
                          (res) => res.password && setPassword({ name: r.name ?? "", phone: r.phone ?? "", password: res.password }),
                        );
                      }}
                    >
                      {busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Tạo tài khoản thành viên
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {noteFor && <NoteDialog row={noteFor} onClose={() => setNoteFor(null)} />}
      {password && (
        <Dialog open onOpenChange={(o) => !o && setPassword(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Đã tạo tài khoản thành viên</DialogTitle>
              <DialogDescription>Mật khẩu tạm chỉ hiện một lần. Gửi cho tài xế để đăng nhập trang thành viên, rồi nhắc tài xế đổi mật khẩu.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-1 rounded-lg bg-muted p-4 text-sm">
              <p>
                Tài xế: <b>{password.name}</b>
              </p>
              <p>
                Đăng nhập bằng số điện thoại: <b>{password.phone}</b>
              </p>
              <p>
                Mật khẩu tạm: <code className="rounded bg-background px-1.5 py-0.5 text-base font-semibold" data-password>{password.password}</code>
              </p>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  const text = `Tài khoản thành viên HTX Vinaduong\nĐăng nhập: ${window.location.origin}/thanh-vien/dang-nhap\nSố điện thoại: ${password.phone}\nMật khẩu tạm: ${password.password}`;
                  navigator.clipboard.writeText(text).then(() => toast.success("Đã sao chép thông tin đăng nhập"));
                }}
              >
                <Copy /> Sao chép để gửi tài xế
              </Button>
              <Button onClick={() => setPassword(null)}>Xong</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function NoteDialog({ row, onClose }: { row: DriverSignupRow; onClose: () => void }) {
  const router = useRouter();
  const [note, setNote] = useState(row.note ?? "");
  const [busy, start] = useTransition();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ghi chú: {row.name}</DialogTitle>
          <DialogDescription>Ghi chú nội bộ, tài xế không thấy. Ví dụ: hẹn ngày nộp hồ sơ, giấy tờ còn thiếu.</DialogDescription>
        </DialogHeader>
        <Textarea rows={5} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Ghi chú" />
        <DialogFooter>
          <Button
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await saveDriverNote(row.id, note);
                if (r.ok) {
                  toast.success(r.message);
                  onClose();
                } else toast.error(r.error);
                router.refresh();
              })
            }
          >
            {busy && <Loader2 className="animate-spin" />} Lưu ghi chú
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
