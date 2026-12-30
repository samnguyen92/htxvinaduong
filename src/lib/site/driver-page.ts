import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { DEFAULT_DRIVER_PAGE, DriverPageSchema, type DriverPage } from "./driver-page-shared";

export const DRIVER_PAGE_KEY = "driver_page";

/** Nội dung đã lưu; chưa lưu hoặc dữ liệu hỏng thì dùng nội dung mặc định. */
export async function readStoredDriverPage(): Promise<DriverPage> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, DRIVER_PAGE_KEY) });
  if (!row) return DEFAULT_DRIVER_PAGE;
  const parsed = DriverPageSchema.safeParse(row.value);
  if (!parsed.success) {
    console.error("[site] Nội dung trang tài xế không hợp lệ, dùng mặc định:", parsed.error.issues[0]?.message);
    return DEFAULT_DRIVER_PAGE;
  }
  return parsed.data;
}

/** Dùng cho website. Lỗi CSDL không làm hỏng trang: dùng nội dung mặc định. */
export const loadDriverPage = cache(async (): Promise<DriverPage> => {
  try {
    return await readStoredDriverPage();
  } catch (err) {
    console.error("[site] Không đọc được trang tài xế, dùng mặc định:", err);
    return DEFAULT_DRIVER_PAGE;
  }
});
