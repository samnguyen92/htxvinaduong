"use client";

import { useEffect } from "react";
import type { Lang } from "@/lib/lang";

/**
 * Đặt thuộc tính lang của thẻ <html> theo ngôn ngữ trang (gốc là "vi").
 * Trình đọc màn hình và trình duyệt (dịch trang, chọn giọng đọc) dựa vào thuộc tính này;
 * máy tìm kiếm dựa vào thẻ hreflang trong metadata.
 */
export function HtmlLang({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
