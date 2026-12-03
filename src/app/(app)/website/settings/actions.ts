"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { SITE_INFO_KEY, SiteInfoSchema } from "@/lib/site/info";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export async function saveSiteInfo(_prev: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = SiteInfoSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const value = { ...parsed.data, hotline: parsed.data.hotline.replace(/^\+?84/, "0") };
  await db
    .insert(schema.settings)
    .values({ key: SITE_INFO_KEY, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  // Mọi trang website đều hiện hotline/địa chỉ ở header, footer.
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu, website đã cập nhật" };
}
