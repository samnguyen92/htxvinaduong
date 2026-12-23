/** Nhãn và hàm dùng chung cho thành viên (trình duyệt và máy chủ). */
import type { CommissionStatus, MemberStatus, MemberType } from "@/db/schema";

export const MEMBER_TYPES = ["driver", "cooperative", "collaborator", "partner"] as const satisfies readonly MemberType[];

export const MEMBER_TYPE_LABELS: Record<MemberType, string> = {
  driver: "Tài xế",
  cooperative: "Xã viên",
  collaborator: "Cộng tác viên",
  partner: "Đối tác",
};

export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  pending: "Chờ duyệt",
  active: "Đang hoạt động",
  locked: "Đã khoá",
  rejected: "Từ chối",
};

export const MEMBER_STATUS_COLORS: Record<MemberStatus, string> = {
  pending: "bg-amber-500/15 text-amber-800",
  active: "bg-emerald-600/10 text-emerald-700",
  locked: "bg-neutral-500/10 text-neutral-600",
  rejected: "bg-red-600/10 text-red-700",
};

export const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  paid: "Đã chi trả",
  cancelled: "Huỷ",
};

export const COMMISSION_STATUS_COLORS: Record<CommissionStatus, string> = {
  pending: "bg-amber-500/15 text-amber-800",
  approved: "bg-sky-600/10 text-sky-700",
  paid: "bg-emerald-600/10 text-emerald-700",
  cancelled: "bg-neutral-500/10 text-neutral-600",
};

/** Mã giới thiệu: 6 ký tự chữ hoa / số, bỏ các ký tự dễ nhầm (0, O, 1, I, L). */
export const REF_CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
export const REF_CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Cookie ghi nhớ người giới thiệu khi khách bấm link `?ref=MÃ`. */
export const REF_COOKIE = "vd_ref";
export const REF_COOKIE_DAYS = 30;

export function normalizePhone(v: string) {
  return v.replace(/[\s.()-]/g, "").replace(/^\+?84/, "0");
}
export const VN_PHONE_RE = /^0\d{9,10}$/;

export function commissionAmount(base: number, rate: number) {
  return Math.round((base * rate) / 100);
}

export function formatVnd(n: number) {
  return `${new Intl.NumberFormat("vi-VN").format(n)}đ`;
}

/** Che tên khách cho thành viên xem: "Nguyễn Văn An" → "Nguyễn V. A." */
export function maskName(name: string | null) {
  if (!name) return "Khách";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!;
  return [parts[0], ...parts.slice(1).map((p) => `${p[0]}.`)].join(" ");
}
