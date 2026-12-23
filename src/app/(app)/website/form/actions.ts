"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { CONTACT_FORM_KEY } from "@/lib/site/contact-form";
import { ContactFormSettingsSchema } from "@/lib/site/contact-form-shared";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export async function saveContactForm(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = ContactFormSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const value = parsed.data;
  await db
    .insert(schema.settings)
    .values({ key: CONTACT_FORM_KEY, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  // Form nằm ở trang Liên hệ, mọi trang dịch vụ và sản phẩm.
  revalidatePath("/", "layout");
  revalidatePath("/website/form");
  return { ok: true, message: "Đã lưu, form trên website đã cập nhật" };
}
