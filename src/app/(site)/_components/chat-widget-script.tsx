"use client";

import Script from "next/script";
import { useEffect } from "react";
import type { Lang } from "@/lib/lang";

declare global {
  interface Window {
    __vdWidget?: { setLang?: (lang: Lang) => void; open?: (text?: string) => void };
  }
}

/**
 * Tải widget.js một lần; khi khách chuyển giữa trang tiếng Việt và tiếng Anh thì chỉ đổi ngôn ngữ khung chat
 * (lịch sử chat vẫn giữ vì lưu theo trình duyệt).
 */
export function ChatWidgetScript({ widgetKey, lang }: { widgetKey: string; lang: Lang }) {
  useEffect(() => {
    window.__vdWidget?.setLang?.(lang);
  }, [lang]);
  return <Script src="/widget.js" data-key={widgetKey} data-lang={lang} data-mobile-bottom="6" strategy="lazyOnload" />;
}
