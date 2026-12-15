"use client";

import { useState } from "react";
import { Loader2, MessagesSquare } from "lucide-react";
import { cn } from "cn";

/**
 * Nút "Chat với nhân viên về sản phẩm này": mở khung chat của website với câu soạn sẵn
 * (có chữ "gặp nhân viên" nên hội thoại được chuyển cho nhân viên và nhóm Telegram nhận báo).
 * Khung chat chưa bật hoặc chưa tải được thì mở Zalo, không có Zalo thì cuộn tới form đăng ký.
 */
export function ChatAboutProduct({
  productName,
  productPath,
  zaloUrl,
  hasChat,
  className,
}: {
  productName: string;
  productPath: string;
  zaloUrl: string;
  hasChat: boolean;
  className?: string;
}) {
  const [waiting, setWaiting] = useState(false);

  function fallback() {
    if (zaloUrl) window.open(zaloUrl, "_blank", "noopener,noreferrer");
    else document.getElementById("dang-ky-tu-van")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function onClick() {
    const text = `Cho tôi gặp nhân viên tư vấn sản phẩm: ${productName}\n${window.location.origin}${productPath}`;
    if (!hasChat) return fallback();
    // widget.js tải sau cùng (lazyOnload): chờ tối đa 4 giây nếu khách bấm sớm.
    setWaiting(true);
    for (let i = 0; i < 20 && !window.__vdWidget?.open; i++) await new Promise((r) => setTimeout(r, 200));
    setWaiting(false);
    if (window.__vdWidget?.open) window.__vdWidget.open(text);
    else fallback();
  }

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-[15px] font-semibold text-primary-foreground transition-opacity hover:opacity-90",
        className,
      )}
    >
      {waiting ? <Loader2 className="size-5 animate-spin" /> : <MessagesSquare className="size-5" />}
      Chat với nhân viên về sản phẩm này
    </button>
  );
}
