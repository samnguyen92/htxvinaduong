"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Ban, CheckCheck, Copy, Loader2, Pencil, Plus, RotateCcw, Search, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { TripStatus } from "@/db/schema";
import type { MemberOption, TripFilter, TripRow } from "@/lib/member-services";
import { TRIP_STATUS_COLORS, TRIP_STATUS_LABELS, formatDateTime, toLocalInput, tripFee } from "@/lib/member-services-shared";
import { formatVnd } from "@/lib/members-shared";
import type { ActionResult } from "../actions";
import { deleteTrips, saveTrip, saveTripSettings, setTripStatus } from "../service-actions";

type Counts = { assigned: number; accepted: number; declined: number };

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

export function TripsTable({
  rows,
  filter,
  counts,
  members,
  defaultFeeRate,
}: {
  rows: TripRow[];
  filter: TripFilter;
  counts: Counts;
  members: MemberOption[];
  defaultFeeRate: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(filter.q);
  const [editing, setEditing] = useState<{ trip: TripRow | null; copy?: boolean } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { busy, run } = useRun();

  function apply(patch: Partial<TripFilter>) {
    const next = { ...filter, ...patch };
    const sp = new URLSearchParams();
    sp.set("status", next.status);
    if (next.month) sp.set("month", next.month);
    if (next.q) sp.set("q", next.q);
    router.replace(`${pathname}?${sp}`);
  }
  useEffect(() => {
    if (query === filter.q) return;
    const t = setTimeout(() => apply({ q: query }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi người dùng gõ
  }, [query]);

  const done = rows.filter((r) => r.status === "completed");
  const tiles: { key: TripFilter["status"]; label: string; n: number; tone?: string }[] = [
    { key: "assigned", label: "Chờ tài xế nhận", n: counts.assigned, tone: "text-amber-700" },
    { key: "accepted", label: "Tài xế đã nhận", n: counts.accepted },
    { key: "declined", label: "Bị từ chối – cần giao lại", n: counts.declined, tone: "text-red-700" },
  ];

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => (
          <button
            key={t.key}
            onClick={() => apply({ status: filter.status === t.key ? "upcoming" : t.key })}
            className={cn(
              "rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/40",
              filter.status === t.key && "border-primary ring-1 ring-primary",
            )}
          >
            <p className="text-xs text-muted-foreground">{t.label}</p>
            <p className={cn("mt-1 text-xl font-semibold", t.n > 0 && t.tone)}>{t.n}</p>
          </button>
        ))}
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs text-muted-foreground">Hoàn thành (trong danh sách)</p>
          <p className="mt-1 text-xl font-semibold">{done.length}</p>
          <p className="text-xs text-muted-foreground">
            Phí HTX {formatVnd(done.reduce((s, r) => s + r.fee, 0))} / {formatVnd(done.reduce((s, r) => s + r.price, 0))}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm mã, điểm đón / đến, khách, tài xế…" className="pl-8" />
        </div>
        <NativeSelect value={filter.status} onChange={(e) => apply({ status: e.target.value as TripFilter["status"] })} className="w-48" aria-label="Trạng thái">
          <option value="upcoming">Đang chờ chạy</option>
          <option value="all">Tất cả</option>
          {(Object.keys(TRIP_STATUS_LABELS) as TripStatus[]).map((s) => (
            <option key={s} value={s}>
              {TRIP_STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
        <Input
          type="month"
          aria-label="Tháng"
          className="w-40"
          value={filter.month ?? ""}
          onChange={(e) => apply({ month: e.target.value || undefined })}
        />
        <Button variant="outline" onClick={() => setSettingsOpen(true)}>
          <Settings2 /> % phí: {defaultFeeRate}%
        </Button>
        <Button onClick={() => setEditing({ trip: null })}>
          <Plus /> Tạo chuyến
        </Button>
      </div>

      <Card className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Không có chuyến nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Giờ đón</th>
                  <th className="px-3 py-2.5 font-medium">Lộ trình</th>
                  <th className="px-3 py-2.5 font-medium">Khách</th>
                  <th className="px-3 py-2.5 font-medium">Tài xế</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá / phí HTX</th>
                  <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                  <th className="px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="align-top hover:bg-muted/30" data-trip={r.code}>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {formatDateTime(r.pickupAt)}
                      <p className="text-xs text-muted-foreground">{r.code}</p>
                    </td>
                    <td className="max-w-xs px-3 py-3">
                      {r.pickup} → {r.dropoff}
                      {r.vehicleType && <p className="text-xs text-muted-foreground">Xe: {r.vehicleType}</p>}
                    </td>
                    <td className="px-3 py-3">
                      {r.passengerName ?? "—"}
                      <p className="text-xs text-muted-foreground">
                        {[r.passengerPhone, r.passengers && `${r.passengers} người`].filter(Boolean).join(" · ")}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      {r.memberName ?? <span className="text-amber-700">Chưa giao</span>}
                      {r.memberPhone && <p className="text-xs text-muted-foreground">{r.memberPhone}</p>}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {formatVnd(r.price)}
                      <p className="text-xs text-muted-foreground">
                        {r.feeRate}% = {formatVnd(r.fee)}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", TRIP_STATUS_COLORS[r.status])}>
                        {r.memberId || r.status !== "assigned" ? TRIP_STATUS_LABELS[r.status] : "Chưa giao tài xế"}
                      </span>
                      {r.declineReason && r.status === "declined" && <p className="mt-1 text-xs text-red-700">Lý do: {r.declineReason}</p>}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <Button size="icon-sm" variant="ghost" aria-label="Sửa / giao lại" onClick={() => setEditing({ trip: r })}>
                        <Pencil />
                      </Button>
                      <Button size="icon-sm" variant="ghost" aria-label="Nhân bản" onClick={() => setEditing({ trip: r, copy: true })}>
                        <Copy />
                      </Button>
                      {r.status === "accepted" && (
                        <Button size="icon-sm" variant="ghost" aria-label="Đánh dấu hoàn thành" disabled={busy} onClick={() => run(() => setTripStatus(r.id, "completed"))}>
                          <CheckCheck />
                        </Button>
                      )}
                      {r.status !== "cancelled" && r.status !== "completed" ? (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Huỷ chuyến"
                          className="text-red-600"
                          disabled={busy}
                          onClick={() => confirm(`Huỷ chuyến ${r.code}?`) && run(() => setTripStatus(r.id, "cancelled"))}
                        >
                          <Ban />
                        </Button>
                      ) : (
                        <Button size="icon-sm" variant="ghost" aria-label="Mở lại" disabled={busy} onClick={() => run(() => setTripStatus(r.id, "assigned"))}>
                          <RotateCcw />
                        </Button>
                      )}
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Xoá"
                        className="text-red-600"
                        disabled={busy}
                        onClick={() => confirm(`Xoá hẳn chuyến ${r.code}?`) && run(() => deleteTrips([r.id]))}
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

      {editing && (
        <TripDialog
          initial={editing.trip}
          copy={!!editing.copy}
          members={members}
          defaultFeeRate={defaultFeeRate}
          onClose={() => setEditing(null)}
        />
      )}
      {settingsOpen && <FeeDialog value={defaultFeeRate} onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

function FeeDialog({ value, onClose }: { value: number; onClose: () => void }) {
  const { busy, run } = useRun();
  const [v, setV] = useState(String(value));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>% phí HTX mặc định</DialogTitle>
          <DialogDescription>Điền sẵn khi tạo chuyến mới; sửa được từng chuyến. Chuyến đã tạo không đổi.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="fee-default">% phí</Label>
          <Input id="fee-default" type="number" min={0} max={100} step={0.5} value={v} onChange={(e) => setV(e.target.value)} />
        </div>
        <DialogFooter>
          <Button disabled={busy} onClick={() => run(() => saveTripSettings({ defaultFeeRate: Number(v) }), onClose)}>
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TripDialog({
  initial,
  copy,
  members,
  defaultFeeRate,
  onClose,
}: {
  initial: TripRow | null;
  copy: boolean;
  members: MemberOption[];
  defaultFeeRate: number;
  onClose: () => void;
}) {
  const { busy, run } = useRun();
  const editId = copy ? undefined : initial?.id;
  const [v, setV] = useState({
    memberId: (copy ? "" : initial?.memberId) ?? "",
    pickup: initial?.pickup ?? "",
    dropoff: initial?.dropoff ?? "",
    pickupAt: initial && !copy ? toLocalInput(initial.pickupAt) : "",
    passengerName: initial?.passengerName ?? "",
    passengerPhone: initial?.passengerPhone ?? "",
    passengers: initial?.passengers ? String(initial.passengers) : "",
    vehicleType: initial?.vehicleType ?? "",
    price: moneyInput(initial?.price ?? 0),
    feeRate: String(initial?.feeRate ?? defaultFeeRate),
    note: initial?.note ?? "",
    internalNote: initial?.internalNote ?? "",
  });
  const set = (patch: Partial<typeof v>) => setV({ ...v, ...patch });
  const drivers = members.filter((m) => m.type === "driver" || m.type === "cooperative");
  const others = members.filter((m) => m.type !== "driver" && m.type !== "cooperative");
  const lockedDriver = initial && !copy && initial.memberId && !members.some((m) => m.id === initial.memberId);
  const fee = tripFee(money(v.price), Number(v.feeRate) || 0);

  function save() {
    run(
      () =>
        saveTrip({
          id: editId,
          memberId: v.memberId,
          pickup: v.pickup,
          dropoff: v.dropoff,
          pickupAt: v.pickupAt,
          passengerName: v.passengerName,
          passengerPhone: v.passengerPhone,
          passengers: v.passengers ? Number(v.passengers) : null,
          vehicleType: v.vehicleType,
          price: money(v.price),
          feeRate: Number(v.feeRate) || 0,
          note: v.note,
          internalNote: v.internalNote,
        }),
      onClose,
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editId ? `Sửa chuyến ${initial!.code}` : "Tạo chuyến"}</DialogTitle>
          {initial?.status === "declined" && !copy && (
            <DialogDescription className="text-red-700">
              Tài xế đã từ chối{initial.declineReason ? `: ${initial.declineReason}` : ""}. Chọn tài xế khác (hoặc giữ nguyên) rồi lưu để giao lại.
            </DialogDescription>
          )}
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="tr-member">Giao cho tài xế</Label>
            <NativeSelect id="tr-member" value={v.memberId} onChange={(e) => set({ memberId: e.target.value })}>
              <option value="">— Chưa giao —</option>
              {lockedDriver && <option value={initial!.memberId!}>{initial!.memberName} (không còn hoạt động)</option>}
              <optgroup label="Tài xế / xã viên">
                {drivers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.phone}
                    {m.notify ? " · 🔔 nhận báo" : " · chưa bật báo"}
                  </option>
                ))}
              </optgroup>
              {others.length > 0 && (
                <optgroup label="Thành viên khác">
                  {others.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.phone}
                      {m.notify ? " · 🔔 nhận báo" : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tr-pickup">Điểm đón</Label>
            <Input id="tr-pickup" value={v.pickup} onChange={(e) => set({ pickup: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tr-dropoff">Điểm đến</Label>
            <Input id="tr-dropoff" value={v.dropoff} onChange={(e) => set({ dropoff: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tr-at">Giờ đón</Label>
            <Input id="tr-at" type="datetime-local" value={v.pickupAt} onChange={(e) => set({ pickupAt: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tr-vehicle">Loại xe</Label>
            <Input id="tr-vehicle" value={v.vehicleType} onChange={(e) => set({ vehicleType: e.target.value })} placeholder="7 chỗ" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tr-pname">Tên khách</Label>
            <Input id="tr-pname" value={v.passengerName} onChange={(e) => set({ passengerName: e.target.value })} />
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="tr-pphone">SĐT khách</Label>
              <Input id="tr-pphone" inputMode="tel" value={v.passengerPhone} onChange={(e) => set({ passengerPhone: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tr-pax">Số khách</Label>
              <Input id="tr-pax" type="number" min={1} max={60} value={v.passengers} onChange={(e) => set({ passengers: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tr-price">Giá chuyến (đ)</Label>
            <Input id="tr-price" inputMode="numeric" value={v.price} onChange={(e) => set({ price: moneyInput(money(e.target.value)) })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tr-fee">% phí HTX</Label>
            <Input id="tr-fee" type="number" min={0} max={100} step={0.5} value={v.feeRate} onChange={(e) => set({ feeRate: e.target.value })} />
          </div>
          <p className="text-sm text-muted-foreground sm:col-span-2">
            Phí HTX <b className="text-foreground">{formatVnd(fee)}</b> · tài xế nhận{" "}
            <b className="text-emerald-700">{formatVnd(money(v.price) - fee)}</b>
          </p>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="tr-note">Ghi chú cho tài xế</Label>
            <Textarea id="tr-note" rows={2} value={v.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="tr-internal">Ghi chú nội bộ</Label>
            <Textarea id="tr-internal" rows={2} value={v.internalNote} onChange={(e) => set({ internalNote: e.target.value })} placeholder="Tài xế không thấy" />
          </div>
        </div>
        <DialogFooter>
          <Button disabled={busy} onClick={save}>
            {busy && <Loader2 className="animate-spin" />} {editId ? "Lưu" : "Tạo chuyến"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
