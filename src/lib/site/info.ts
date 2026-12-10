import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { Lang } from "@/lib/lang";

export const SITE_INFO_KEY = "site_info";

/** Thông tin liên hệ hiển thị trên website. Admin sửa trong Website → Thông tin chung. */
export const SiteInfoSchema = z.object({
  address: z.string().trim().min(5, "Nhập địa chỉ").max(200),
  hotline: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.()-]/g, ""))
    .pipe(z.string().regex(/^(\+?84|0)\d{8,10}$/, "Số hotline không hợp lệ")),
  zaloUrl: z.string().trim().max(200).pipe(z.union([z.literal(""), z.url("Link Zalo không hợp lệ")])),
  facebookUrl: z.string().trim().max(200).pipe(z.union([z.literal(""), z.url("Link Facebook không hợp lệ")])),
  email: z.string().trim().max(120).pipe(z.union([z.literal(""), z.email("Email không hợp lệ")])),
  taxCode: z.string().trim().max(40),
  workingHours: z.string().trim().max(120),
  /** Bản tiếng Anh cho website /en. Để trống thì dùng bản tiếng Việt. */
  addressEn: z.string().trim().max(200).optional(),
  workingHoursEn: z.string().trim().max(120).optional(),
});

export type SiteInfoInput = z.input<typeof SiteInfoSchema>;
type Stored = z.output<typeof SiteInfoSchema>;

/** Giá trị mặc định (dùng khi admin chưa lưu hoặc không đọc được CSDL). */
export const DEFAULT_SITE_INFO: Stored = {
  address: "212B/32 Nguyễn Trãi, Quận 1, TP.HCM",
  hotline: "0901195816",
  zaloUrl: "https://zalo.me/0901195816",
  facebookUrl: "",
  email: "",
  taxCode: "",
  workingHours: "Thứ 2 – Chủ nhật, 7:00 – 21:00",
  addressEn: "212B/32 Nguyen Trai Street, District 1, Ho Chi Minh City",
  workingHoursEn: "Monday – Sunday, 7:00 am – 9:00 pm",
};

/** 0901195816 → 090.119.5816 */
export function formatPhone(phone: string) {
  const local = phone.replace(/^\+?84/, "0");
  return /^0\d{9}$/.test(local) ? `${local.slice(0, 3)}.${local.slice(3, 6)}.${local.slice(6)}` : phone;
}

export type SiteInfo = Stored & { hotlineDisplay: string; telHref: string };

export async function readStoredSiteInfo(): Promise<Stored> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, SITE_INFO_KEY) });
  const parsed = SiteInfoSchema.partial().safeParse(row?.value ?? {});
  return { ...DEFAULT_SITE_INFO, ...(parsed.success ? parsed.data : {}) };
}

/** Dùng cho các trang website. Không để lỗi CSDL làm hỏng trang: trả về giá trị mặc định. */
const loadSiteInfo = cache(async (): Promise<Stored> => {
  try {
    return await readStoredSiteInfo();
  } catch (err) {
    console.error("[site] Không đọc được thông tin chung, dùng mặc định:", err);
    return DEFAULT_SITE_INFO;
  }
});

/**
 * Thông tin hiển thị theo ngôn ngữ: bản tiếng Anh lấy địa chỉ / giờ làm việc tiếng Anh nếu admin đã nhập,
 * chưa nhập thì dùng bản tiếng Việt.
 */
export async function getSiteInfo(lang: Lang = "vi"): Promise<SiteInfo> {
  const info = await loadSiteInfo();
  const localized =
    lang === "en"
      ? { ...info, address: info.addressEn || info.address, workingHours: info.workingHoursEn || info.workingHours }
      : info;
  return { ...localized, hotlineDisplay: formatPhone(info.hotline), telHref: `tel:${info.hotline}` };
}
