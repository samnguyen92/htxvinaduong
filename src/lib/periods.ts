/**
 * Khoảng thời gian thống kê theo ngày giờ Việt Nam, dạng YYYY-MM-DD (cả hai đầu đều tính).
 * Dùng chung cho trang Thống kê website và lệnh /thongke trong nhóm Telegram.
 */
export const TZ = "Asia/Ho_Chi_Minh";

export type Period = {
  /** today | yesterday | số ngày (7, 30...) */
  key: string;
  /** Ví dụ: "hôm nay", "7 ngày qua". */
  label: string;
  start: string;
  end: string;
  days: number;
};

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });

/** Ngày hôm nay (giờ Việt Nam). */
export function vnToday() {
  return fmt.format(new Date());
}

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 2026-12-15 → 15/12/2026 */
export function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export const MAX_DAYS = 90;

export function periodFor(key: "today" | "yesterday" | number): Period {
  const today = vnToday();
  if (key === "today") return { key, label: "hôm nay", start: today, end: today, days: 1 };
  if (key === "yesterday") {
    const y = addDays(today, -1);
    return { key, label: "hôm qua", start: y, end: y, days: 1 };
  }
  const days = Math.min(MAX_DAYS, Math.max(1, Math.round(key)));
  return { key: String(days), label: `${days} ngày qua`, start: addDays(today, -(days - 1)), end: today, days };
}

/** Kỳ liền trước, cùng số ngày, để so sánh. */
export function previousPeriod(p: Period): Period {
  const label = p.key === "today" ? "hôm qua" : p.key === "yesterday" ? "hôm kia" : "kỳ trước";
  return { key: `prev-${p.key}`, label, start: addDays(p.start, -p.days), end: addDays(p.start, -1), days: p.days };
}

/** Bỏ dấu tiếng Việt, chữ thường. */
export function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

/**
 * Đọc khoảng thời gian từ câu hỏi tự do: "hôm qua", "7 ngày", "tuần này", "tháng", "90"...
 * Không nhắc gì thì là hôm nay.
 */
export function parsePeriodText(text: string): Period {
  const t = plain(text);
  if (/\b(hom ?qua|yesterday)\b/.test(t)) return periodFor("yesterday");
  const n = t.match(/\b(\d{1,3})\s*(ngay|d|days?)?\b/);
  if (n) return periodFor(Number(n[1]));
  if (/\b(tuan|week)\b/.test(t)) return periodFor(7);
  if (/\b(thang|month)\b/.test(t)) return periodFor(30);
  if (/\b(quy|quarter)\b/.test(t)) return periodFor(90);
  return periodFor("today");
}
