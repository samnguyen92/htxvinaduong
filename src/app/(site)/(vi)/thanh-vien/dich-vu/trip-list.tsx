"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Phone, Users } from "lucide-react";
import { cn } from "cn";
import type { MemberTrip } from "@/lib/member-services";
import { formatVnd } from "@/lib/members-shared";
import { TRIP_STATUS_COLORS, TRIP_STATUS_LABELS, formatDateTime } from "@/lib/member-services-shared";
import { respondTrip } from "../actions";

const LABELS: Partial<Record<MemberTrip["status"], string>> = { assigned: "Chờ bạn nhận", accepted: "Đã nhận" };

function TripCard({ t }: { t: MemberTrip }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");

  function act(action: "accept" | "decline" | "complete") {
    start(async () => {
      const r = await respondTrip({ id: t.id, action, reason: action === "decline" ? reason : undefined });
      setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
      if (r.ok) {
        setDeclining(false);
        router.refresh();
      }
    });
  }

  const btn = "rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60";
  return (
    <article className={cn("rounded-xl border p-4", t.status === "assigned" && "border-amber-400 bg-amber-50/50")} data-trip={t.code}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{t.code}</p>
          <p className="font-semibold">{formatDateTime(t.pickupAt)}</p>
        </div>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", TRIP_STATUS_COLORS[t.status])}>
          {LABELS[t.status] ?? TRIP_STATUS_LABELS[t.status]}
        </span>
      </div>
      <p className="mt-2 flex items-start gap-1.5 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          {t.pickup} <span className="text-muted-foreground">→</span> {t.dropoff}
        </span>
      </p>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {t.passengerName && <span>Khách: {t.passengerName}</span>}
        {t.passengers && (
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" /> {t.passengers} người
          </span>
        )}
        {t.vehicleType && <span>Xe: {t.vehicleType}</span>}
        {t.passengerPhone && (
          <a href={`tel:${t.passengerPhone}`} className="inline-flex items-center gap-1 font-medium text-primary">
            <Phone className="size-3.5" /> {t.passengerPhone}
          </a>
        )}
      </div>
      <p className="mt-1 text-sm">
        Giá chuyến <b>{formatVnd(t.price)}</b>
        {t.fee > 0 && (
          <span className="text-muted-foreground">
            {" "}
            · phí HTX {t.feeRate}% ({formatVnd(t.fee)}) · bạn nhận <b className="text-emerald-700">{formatVnd(t.price - t.fee)}</b>
          </span>
        )}
      </p>
      {t.note && <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">Ghi chú: {t.note}</p>}

      {(t.status === "assigned" || t.status === "accepted") && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {t.status === "assigned" && (
            <button type="button" disabled={pending} onClick={() => act("accept")} className={cn(btn, "bg-primary text-primary-foreground")}>
              Nhận chuyến
            </button>
          )}
          {t.status === "accepted" && (
            <button type="button" disabled={pending} onClick={() => act("complete")} className={cn(btn, "bg-emerald-600 text-white")}>
              Hoàn thành
            </button>
          )}
          {!declining && (
            <button type="button" disabled={pending} onClick={() => setDeclining(true)} className={cn(btn, "border hover:bg-muted")}>
              Từ chối
            </button>
          )}
        </div>
      )}
      {declining && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Lý do từ chối (bận, xe hỏng…)"
            maxLength={300}
            className="min-w-0 flex-1 rounded-full border px-4 py-2 text-sm"
          />
          <button type="button" disabled={pending || !reason.trim()} onClick={() => act("decline")} className={cn(btn, "bg-red-600 text-white")}>
            Gửi từ chối
          </button>
          <button type="button" onClick={() => setDeclining(false)} className={cn(btn, "hover:bg-muted")}>
            Huỷ
          </button>
        </div>
      )}
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={cn("mt-2 text-sm font-medium", msg.ok ? "text-emerald-700" : "text-destructive")}>
          {msg.text}
        </p>
      )}
    </article>
  );
}

export function TripList({ trips }: { trips: MemberTrip[] }) {
  const [showOld, setShowOld] = useState(false);
  const open = trips
    .filter((t) => t.status === "assigned" || t.status === "accepted")
    .sort((a, b) => a.pickupAt.localeCompare(b.pickupAt));
  const old = trips.filter((t) => t.status !== "assigned" && t.status !== "accepted");
  return (
    <div className="space-y-3">
      {open.length === 0 && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Hiện chưa có chuyến nào cần chạy.</p>
      )}
      {open.map((t) => (
        <TripCard key={t.id} t={t} />
      ))}
      {old.length > 0 && (
        <>
          <button type="button" onClick={() => setShowOld((v) => !v)} className="text-sm font-medium text-primary">
            {showOld ? "Ẩn" : "Xem"} lịch sử chuyến ({old.length})
          </button>
          {showOld && old.map((t) => <TripCard key={t.id} t={t} />)}
        </>
      )}
    </div>
  );
}
