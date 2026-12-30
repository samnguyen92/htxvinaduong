"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { DRIVER_PAGE_KEY } from "@/lib/site/driver-page";
import { DEFAULT_DRIVER_PAGE, DriverPageSchema, type DriverPage } from "@/lib/site/driver-page-shared";
import { DRIVER_PAGE_PATH } from "@/lib/site/driver-page-shared";
import type { ActionResult } from "../settings/actions";

function refresh() {
  revalidatePath(DRIVER_PAGE_PATH);
  // Menu website có mục "Đăng ký tài xế" khi trang đang bật.
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

export async function saveDriverPage(input: DriverPage): Promise<ActionResult> {
  await requireAdmin();
  const parsed = DriverPageSchema.safeParse(input);
  if (!parsed.success) {
    const i = parsed.error.issues[0]!;
    const where = { advantages: "Ưu điểm", steps: "Các bước", faq: "Hỏi đáp", driverDocs: "Giấy tờ tài xế", carDocs: "Giấy tờ xe", apps: "Danh sách app" }[
      String(i.path[0])
    ];
    return { ok: false, error: where ? `${where}: ${i.code === "too_big" ? "quá nhiều mục hoặc dòng quá dài" : i.message}` : i.message };
  }
  await db
    .insert(schema.settings)
    .values({ key: DRIVER_PAGE_KEY, value: parsed.data })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: parsed.data } });
  refresh();
  return { ok: true, message: "Đã lưu, trang tài xế đã cập nhật" };
}

export async function resetDriverPage(): Promise<ActionResult> {
  await requireAdmin();
  await db
    .insert(schema.settings)
    .values({ key: DRIVER_PAGE_KEY, value: DEFAULT_DRIVER_PAGE })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: DEFAULT_DRIVER_PAGE } });
  refresh();
  return { ok: true, message: "Đã khôi phục nội dung mẫu" };
}
