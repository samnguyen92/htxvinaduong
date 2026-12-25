/** Đối tác và ưu đãi: nhãn, màu, hàm kiểm tra (dùng ở cả trình duyệt và máy chủ). */
import type { OfferStatus, PartnerStatus } from "@/db/schema";

export const PARTNERS_PATH = "/doi-tac";
export const partnerPath = (slug: string) => `${PARTNERS_PATH}/${slug}`;
export const offerGoPath = (id: string) => `/go/${id}`;

export const PARTNER_STATUS_LABELS: Record<PartnerStatus, string> = { active: "Đang hiện", hidden: "Đang ẩn" };

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  pending: "Chờ duyệt",
  approved: "Đang hiện",
  rejected: "Bị từ chối",
  hidden: "Đã ẩn",
};
export const OFFER_STATUS_COLORS: Record<OfferStatus, string> = {
  pending: "bg-amber-500/15 text-amber-800",
  approved: "bg-emerald-600/10 text-emerald-700",
  rejected: "bg-red-600/10 text-red-700",
  hidden: "bg-neutral-500/10 text-neutral-600",
};

/** Ưu đãi đang trong hạn (ngày YYYY-MM-DD theo giờ Việt Nam). */
export function offerInPeriod(o: { validFrom: string | null; validTo: string | null }, today: string) {
  return (!o.validFrom || o.validFrom <= today) && (!o.validTo || o.validTo >= today);
}

/** Chỉ nhận link http(s); trả về link đã chuẩn hoá hoặc null. */
export function safeHttpUrl(v: string) {
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Link sang trang đối tác: gắn mã thành viên (nếu ưu đãi có tham số) và nguồn Vinaduong. */
export function partnerTargetUrl(url: string, refParam: string | null, code: string | null) {
  const u = new URL(url);
  if (refParam && code) u.searchParams.set(refParam, code);
  if (!u.searchParams.has("utm_source")) {
    u.searchParams.set("utm_source", "vinaduong");
    u.searchParams.set("utm_medium", "partner_offer");
  }
  return u.toString();
}

export const REF_PARAM_RE = /^[A-Za-z][A-Za-z0-9_-]{0,29}$/;
