import type { CustomerIntent, ServiceContent } from "@/db/schema";

/**
 * Phần dùng chung (trình duyệt + máy chủ) cho dịch vụ và sản phẩm của website.
 * Phần đọc CSDL nằm ở `catalog.ts`.
 */

export type { ServiceContent };

/** Biểu tượng chọn được cho một dịch vụ (vẽ ở `_components/parts.tsx`). */
export const SERVICE_ICONS = {
  steering: "Vô lăng",
  handshake: "Bắt tay",
  building: "Toà nhà",
  car: "Ô tô",
  badge: "Phù hiệu",
  loan: "Tiền / vay vốn",
  shield: "Bảo hiểm",
  training: "Tập huấn",
  wrench: "Sửa chữa",
  briefcase: "Cặp tài liệu",
} as const;
export type ServiceIcon = keyof typeof SERVICE_ICONS;

export function isServiceIcon(v: string): v is ServiceIcon {
  return v in SERVICE_ICONS;
}

/** Nhóm khách chọn được cho dịch vụ (không có "Chưa rõ"). */
export const SERVICE_INTENTS = ["driver_rent", "owner_join", "company_rent", "other"] as const satisfies CustomerIntent[];
export type ServiceIntent = (typeof SERVICE_INTENTS)[number];

export type Service = ServiceContent & {
  /** Mã dịch vụ = đường dẫn tiếng Việt (lưu trong form đăng ký). */
  id: string;
  /** Đường dẫn theo ngôn ngữ đang xem. */
  slug: string;
  href: string;
  /** Đường dẫn ở cả hai ngôn ngữ; en = null khi dịch vụ chưa có bản tiếng Anh. */
  slugs: { vi: string; en: string | null };
  intent: ServiceIntent;
  icon: ServiceIcon;
};

export const EMPTY_SERVICE_CONTENT: ServiceContent = {
  title: "",
  audience: "",
  summary: "",
  intro: "",
  benefits: [],
  requirements: [],
  steps: [],
  faqs: [],
};

/** Cặp đường dẫn vi / en của các dịch vụ, cho nút đổi ngôn ngữ. */
export type ServiceSlugPair = { vi: string; en: string | null };

const priceFormat = new Intl.NumberFormat("vi-VN");

/** 320000 → "320.000₫" */
export function formatPrice(v: number | null | undefined) {
  return v == null ? null : `${priceFormat.format(v)}₫`;
}

/** Đường dẫn sản phẩm trên website (chỉ có bản tiếng Việt). */
export const PRODUCTS_PATH = "/san-pham";
export const productPath = (slug: string) => `${PRODUCTS_PATH}/${slug}`;
/** Lọc theo danh mục: /san-pham?danh-muc=dau-nhot */
export const productCategoryPath = (slug: string) => `${PRODUCTS_PATH}?danh-muc=${encodeURIComponent(slug)}`;
