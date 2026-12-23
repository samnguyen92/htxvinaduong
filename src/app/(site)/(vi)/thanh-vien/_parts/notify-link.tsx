"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Loader2 } from "lucide-react";
import { cn } from "cn";
import { startNotifyLink, stopNotify } from "../actions";
import { CopyLink } from "./copy-link";

export type NotifyBot = { id: string; type: "telegram" | "zalo_bot"; name: string; botName?: string };

/** Thành viên kết nối Zalo / Telegram để bot của HTX nhắn khi có chuyến mới. */
export function NotifyLink({
  bots,
  linked,
  initialCode,
  compact,
}: {
  bots: NotifyBot[];
  linked: { channel: string; name: string | null } | null;
  initialCode: { code: string; expiresAt: number } | null;
  compact?: boolean;
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Đang chờ gửi mã cho bot: tải lại trang vài giây một lần để thấy "đã kết nối".
  useEffect(() => {
    if (!code || linked) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [code, linked, router]);

  if (bots.length === 0) return compact ? null : <p className="text-sm text-muted-foreground">HTX chưa bật bot Zalo / Telegram để nhắn báo.</p>;

  const btn = "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60";

  if (linked) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/10 px-3 py-1.5 font-medium text-emerald-700">
          <BellRing className="size-4" /> Đang nhận báo qua {linked.channel}
          {linked.name ? ` (${linked.name})` : ""}
        </span>
        {!compact && (
          <button
            type="button"
            disabled={pending}
            className={cn(btn, "border hover:bg-muted")}
            onClick={() =>
              confirm("Tắt nhận báo chuyến đi?") &&
              start(async () => {
                await stopNotify();
                router.refresh();
              })
            }
          >
            Tắt nhận báo
          </button>
        )}
      </div>
    );
  }

  const tg = bots.find((b) => b.type === "telegram" && b.botName);
  const zalo = bots.find((b) => b.type === "zalo_bot");
  return (
    <div className={cn("space-y-3 text-sm", compact && "rounded-xl border border-amber-300 bg-amber-50 p-4")}>
      {compact && <p className="font-semibold text-amber-900">🔔 Bật nhận báo để biết ngay khi được giao chuyến mới</p>}
      {!code ? (
        <button
          type="button"
          disabled={pending}
          className={cn(btn, "bg-primary text-primary-foreground")}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await startNotifyLink();
              if (r.ok) setCode({ code: r.code, expiresAt: r.expiresAt });
              else setError(r.error);
            })
          }
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" />} Bật nhận báo qua {[zalo && "Zalo", tg && "Telegram"].filter(Boolean).join(" / ")}
        </button>
      ) : (
        <div className="space-y-3 rounded-xl border bg-background p-4" data-notify-code={code.code}>
          <p>
            Mã kết nối của bạn: <b className="font-mono text-lg tracking-widest">{code.code}</b>{" "}
            <span className="text-muted-foreground">(dùng trong 30 phút)</span>
          </p>
          {zalo && (
            <div>
              <p className="font-medium">Qua Zalo</p>
              <p className="text-muted-foreground">
                Mở Zalo, tìm bot <b className="text-foreground">{zalo.botName ?? zalo.name}</b> rồi nhắn:{" "}
                <b className="font-mono text-foreground">KETNOI {code.code}</b>
              </p>
            </div>
          )}
          {tg && (
            <div>
              <p className="font-medium">Qua Telegram</p>
              <a
                href={`https://t.me/${tg.botName}?start=tv_${code.code}`}
                target="_blank"
                rel="noopener"
                className={cn(btn, "mt-1 bg-sky-600 text-white")}
              >
                Mở Telegram và bấm Start
              </a>
            </div>
          )}
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Đang chờ bạn nhắn mã cho bot…
            <CopyLink url={`KETNOI ${code.code}`} label="Chép tin nhắn" share={false} />
          </div>
        </div>
      )}
      {error && <p className="text-destructive">{error}</p>}
    </div>
  );
}
