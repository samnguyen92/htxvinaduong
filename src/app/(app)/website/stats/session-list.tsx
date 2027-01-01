import Link from "next/link";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { TZ } from "@/lib/periods";
import type { RecentSession } from "@/lib/site-analytics";
import { Badge } from "@/components/ui/badge";

const regions = new Intl.DisplayNames(["vi"], { type: "region" });
const clock = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });

export function placeName(city: string | null, country: string | null) {
  let c = country;
  try {
    if (country && /^[A-Z]{2}$/.test(country)) c = regions.of(country) ?? country;
  } catch {}
  return [city, c].filter(Boolean).join(", ") || "Không rõ";
}

export function shortDuration(sec: number) {
  const s = Math.round(sec);
  if (s < 60) return `${s} giây`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} phút ${s % 60 ? `${s % 60} giây` : ""}`.trim() : `${Math.floor(m / 60)} giờ ${m % 60} phút`;
}

function ago(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "vừa xong";
  if (min < 60) return `${min} phút trước`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} giờ trước`;
  return clock.format(new Date(iso));
}

const DeviceIcon = ({ device }: { device: string }) =>
  device === "Điện thoại" ? <Smartphone className="size-4" /> : device === "Máy tính bảng" ? <Tablet className="size-4" /> : <Monitor className="size-4" />;

/** Danh sách phiên truy cập: mỗi dòng là một lần khách vào website và các trang đã xem. */
export function SessionList({ sessions, linkVisitor = true }: { sessions: RecentSession[]; linkVisitor?: boolean }) {
  if (!sessions.length) return <p className="text-sm text-muted-foreground">Chưa có lượt truy cập nào.</p>;
  return (
    <ul className="divide-y">
      {sessions.map((s) => {
        const shown = s.paths.slice(0, 6);
        const visitor = s.isNew ? "Khách mới" : `Quay lại · lần ${s.visits}`;
        return (
          <li key={s.sessionId} className="grid gap-1.5 py-3 text-sm first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                {s.online && <span className="size-2 rounded-full bg-emerald-500" title="Đang xem website" />}
                {ago(s.start)}
              </span>
              {linkVisitor ? (
                <Link href={`/website/stats/visitor/${s.visitorId}`} className="hover:underline">
                  <Badge variant={s.isNew ? "default" : "secondary"}>{visitor}</Badge>
                </Link>
              ) : (
                <Badge variant={s.isNew ? "default" : "secondary"}>{visitor}</Badge>
              )}
              <span className="text-muted-foreground">
                Từ <b className="font-medium text-foreground">{s.source}</b>
                {s.campaign && ` (${s.campaign})`}
              </span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <DeviceIcon device={s.device} /> {s.browser} · {s.os}
              </span>
              <span className="text-muted-foreground">{placeName(s.city, s.country)}</span>
              <span className="ml-auto text-xs text-muted-foreground">
                {s.paths.length} trang · {shortDuration(s.durationSec)}
              </span>
            </div>
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
              {shown.map((p, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  {i > 0 && <span aria-hidden>→</span>}
                  <a href={p} target="_blank" rel="noopener noreferrer" className="rounded bg-muted px-1.5 py-0.5 font-mono hover:text-foreground">
                    {p}
                  </a>
                </span>
              ))}
              {s.paths.length > shown.length && <span>… +{s.paths.length - shown.length}</span>}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
