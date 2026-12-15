import type { Lang } from "@/lib/lang";
import type { PageKey } from "./i18n";

/**
 * Nội dung website công khai, tiếng Việt và tiếng Anh.
 * - Thông tin liên hệ (hotline, địa chỉ, Zalo...) do admin sửa trong Website → Thông tin chung: xem `info.ts`.
 * - Dịch vụ và sản phẩm lưu trong CSDL, admin sửa trong Website → Dịch vụ / Sản phẩm: xem `catalog.ts`.
 * - Nội dung giới thiệu bên dưới là nội dung mẫu ("TODO nội dung"), cần HTX xác nhận.
 *   Sửa tiếng Việt thì nhớ sửa luôn bản tiếng Anh tương ứng.
 */

type Text = Record<Lang, string>;

/** Phần cố định của thương hiệu. */
const SITE = {
  name: { vi: "HTX Vận tải Vinaduong", en: "Vinaduong Transport Cooperative" },
  shortName: { vi: "Vinaduong", en: "Vinaduong" },
  fullName: { vi: "Hợp tác xã Vận tải Vinaduong", en: "Vinaduong Transport Cooperative" },
  tagline: {
    vi: "Đồng hành cùng tài xế, chủ xe và doanh nghiệp vận tải tại TP.HCM",
    en: "Supporting drivers, car owners and businesses in Ho Chi Minh City",
  },
  description: {
    vi: "Hợp tác xã Vận tải Vinaduong cho tài xế thuê xe, nhận xe ô tô gia nhập hợp tác xã và cung cấp xe cho doanh nghiệp tại TP.HCM.",
    en: "Vinaduong Transport Cooperative rents cars to drivers, registers privately owned cars under the cooperative and provides vehicles for businesses in Ho Chi Minh City.",
  },
} satisfies Record<string, Text>;

export function siteText(lang: Lang) {
  return {
    name: SITE.name[lang],
    shortName: SITE.shortName[lang],
    fullName: SITE.fullName[lang],
    tagline: SITE.tagline[lang],
    description: SITE.description[lang],
  };
}

/** Bản tiếng Việt, dùng ở trang quản trị, sitemap và những chỗ không theo ngôn ngữ. */
export const site = siteText("vi");

/** Lý do chọn Vinaduong (không dùng con số chưa xác thực). */
const REASONS: Record<Lang, { title: string; text: string }[]> = {
  vi: [
    { title: "Đúng quy định", text: "Hồ sơ, phù hiệu và hợp đồng rõ ràng, minh bạch." },
    { title: "Thủ tục nhanh", text: "Nhân viên hướng dẫn từng bước, hạn chế đi lại." },
    { title: "Hỗ trợ tận tình", text: "Có người hỗ trợ khi xe gặp sự cố hoặc cần giấy tờ." },
    { title: "Tư vấn mọi lúc", text: "Trợ lý tự động trả lời 24/7 trên website, Zalo và Facebook." },
  ],
  en: [
    { title: "Fully compliant", text: "Clear, transparent records, badges and contracts." },
    { title: "Fast paperwork", text: "Our staff guide you step by step, so you make fewer trips." },
    { title: "Real support", text: "Someone to help when a car breaks down or you need documents." },
    { title: "Answers any time", text: "Our assistant replies 24/7 on the website, Zalo and Facebook, in English or Vietnamese." },
  ],
};

export function getReasons(lang: Lang) {
  return REASONS[lang];
}

/** Mục menu chính. Mục có `children` hiện menu thả xuống (xem `menu.ts`). */
export const NAV: { page: PageKey | "products"; label: Text }[] = [
  { page: "home", label: { vi: "Trang chủ", en: "Home" } },
  { page: "about", label: { vi: "Giới thiệu", en: "About" } },
  { page: "services", label: { vi: "Dịch vụ và tư vấn", en: "Services" } },
  { page: "products", label: { vi: "Sản phẩm", en: "Products" } },
  { page: "news", label: { vi: "Tin tức", en: "News" } },
  { page: "contact", label: { vi: "Liên hệ", en: "Contact" } },
];
