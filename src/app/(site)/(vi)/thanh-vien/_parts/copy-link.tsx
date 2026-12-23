"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { cn } from "cn";

/** Nút sao chép link giới thiệu (điện thoại có nút Chia sẻ của hệ thống). */
export function CopyLink({
  url,
  label = "Copy link",
  className,
  share = true,
}: {
  url: string;
  label?: string;
  className?: string;
  share?: boolean;
}) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Sao chép link:", url);
      return;
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  }
  return (
    <span className={cn("inline-flex gap-1.5", className)}>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-muted"
      >
        {done ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
        {done ? "Đã copy" : label}
      </button>
      {share && <ShareButton url={url} />}
    </span>
  );
}

function ShareButton({ url }: { url: string }) {
  const [can] = useState(() => typeof navigator !== "undefined" && "share" in navigator);
  if (!can) return null;
  return (
    <button
      type="button"
      aria-label="Chia sẻ"
      onClick={() => navigator.share({ url }).catch(() => {})}
      className="inline-flex items-center rounded-full border px-2 py-1.5 transition-colors hover:bg-muted"
    >
      <Share2 className="size-3.5" />
    </button>
  );
}
