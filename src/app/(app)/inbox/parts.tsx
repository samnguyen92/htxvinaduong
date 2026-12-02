"use client";

import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { CHANNEL_LABELS } from "@/lib/channels/types";

type ChannelType = keyof typeof CHANNEL_LABELS;

const CHANNEL_STYLE: Record<ChannelType, { short: string; className: string }> = {
  zalo: { short: "Zalo", className: "bg-[#0068ff] text-white" },
  facebook: { short: "Messenger", className: "bg-[#0866ff] text-white" },
  telegram: { short: "Telegram", className: "bg-[#229ed9] text-white" },
  web: { short: "Website", className: "bg-neutral-800 text-white" },
};

export function ChannelDot({ channel }: { channel: ChannelType | null }) {
  if (!channel) return null;
  const s = CHANNEL_STYLE[channel];
  return <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", s.className)}>{s.short}</span>;
}

export function contactDisplayName(c: { contactName: string | null; contactPhone?: string | null; contactExternalId?: string | null }) {
  if (c.contactName) return c.contactName;
  if (c.contactPhone) return c.contactPhone;
  return `Khách #${(c.contactExternalId ?? "").slice(-4).toUpperCase() || "?"}`;
}

export function ContactAvatar({
  name,
  url,
  channel,
  size = 40,
}: {
  name: string;
  url: string | null;
  channel?: ChannelType | null;
  size?: number;
}) {
  const initials = name
    .replace(/^Khách #/, "")
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full rounded-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span className="grid size-full place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
          {initials || "?"}
        </span>
      )}
      {channel && (
        <span
          className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-background", CHANNEL_STYLE[channel].className)}
        />
      )}
    </span>
  );
}

const rtf = new Intl.RelativeTimeFormat("vi", { numeric: "auto" });

export function timeAgo(iso: string) {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "vừa xong";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 7 * 86400) return rtf.format(Math.round(diff / 86400), "day");
  return new Date(iso).toLocaleDateString("vi-VN");
}

export function clockTime(iso: string) {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
}

/** Gọi lại hàm định kỳ khi tab đang hiển thị. */
export function usePolling(fn: () => void, ms: number) {
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") fn();
    }, ms);
    return () => clearInterval(t);
  }, [fn, ms]);
}
