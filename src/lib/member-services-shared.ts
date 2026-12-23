/** Hợp đồng và chuyến đi của thành viên: nhãn, màu, hàm tính (dùng ở cả trình duyệt và máy chủ). */
import type { ContractCycle, ContractStatus, TripStatus } from "@/db/schema";

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  pending: "Chờ ký / chờ bắt đầu",
  active: "Đang hiệu lực",
  ended: "Đã kết thúc",
  cancelled: "Đã huỷ",
};
export const CONTRACT_STATUS_COLORS: Record<ContractStatus, string> = {
  pending: "bg-amber-500/15 text-amber-800",
  active: "bg-emerald-600/10 text-emerald-700",
  ended: "bg-neutral-500/10 text-neutral-600",
  cancelled: "bg-red-600/10 text-red-700",
};
export const CONTRACT_CYCLE_LABELS: Record<ContractCycle, string> = {
  monthly: "Trả theo tháng",
  once: "Trả một lần",
};

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  assigned: "Chờ tài xế nhận",
  accepted: "Tài xế đã nhận",
  declined: "Tài xế từ chối",
  completed: "Hoàn thành",
  cancelled: "Đã huỷ",
};
export const TRIP_STATUS_COLORS: Record<TripStatus, string> = {
  assigned: "bg-amber-500/15 text-amber-800",
  accepted: "bg-sky-600/10 text-sky-700",
  declined: "bg-red-600/10 text-red-700",
  completed: "bg-emerald-600/10 text-emerald-700",
  cancelled: "bg-neutral-500/10 text-neutral-600",
};

export const VN_TZ = "Asia/Ho_Chi_Minh";

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function todayVn() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: VN_TZ }).format(new Date());
}

/** "2027-01-05" → "05/01/2027". */
export function formatDate(d: string | null | undefined) {
  if (!d) return "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", {
    timeZone: VN_TZ,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Giá trị cho ô datetime-local theo giờ Việt Nam. */
export function toLocalInput(iso: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: VN_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function tripFee(price: number, feeRate: number) {
  return Math.round((price * feeRate) / 100);
}

/** Cộng `n` tháng vào ngày YYYY-MM-DD, giữ ngày trong tháng (31/1 + 1 tháng = 28/2 hoặc 29/2). */
export function addMonths(d: string, n: number) {
  const [y, m, day] = d.split("-").map(Number) as [number, number, number];
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

/**
 * Lịch thanh toán mặc định: theo tháng từ ngày bắt đầu tới trước ngày kết thúc
 * (không có ngày kết thúc: 12 kỳ đầu), tối đa 60 kỳ; trả một lần: 1 kỳ vào ngày bắt đầu.
 */
export function buildSchedule(c: { startDate: string; endDate: string | null; amount: number; cycle: ContractCycle }) {
  if (c.amount <= 0) return [];
  if (c.cycle === "once") return [{ label: "Thanh toán", dueDate: c.startDate, amount: c.amount }];
  const out: { label: string; dueDate: string; amount: number }[] = [];
  for (let i = 0; i < 60; i++) {
    const due = addMonths(c.startDate, i);
    if (c.endDate ? due >= c.endDate && i > 0 : i >= 12) break;
    const [y, m] = due.split("-");
    out.push({ label: `Kỳ ${i + 1} · tháng ${m}/${y}`, dueDate: due, amount: c.amount });
  }
  return out;
}

/** Số ngày từ hôm nay (giờ VN) tới ngày d; âm = đã qua. */
export function daysUntil(d: string) {
  const a = Date.parse(`${todayVn()}T00:00:00Z`);
  const b = Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}
