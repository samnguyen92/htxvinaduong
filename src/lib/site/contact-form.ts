import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Lang } from "@/lib/lang";
import {
  ContactFormSettingsSchema,
  DEFAULT_CONTACT_FORM,
  resolveContactForm,
  type ContactFormSettings,
  type FormPlacement,
} from "./contact-form-shared";

export const CONTACT_FORM_KEY = "contact_form";

/** Cấu hình đã lưu; chưa lưu hoặc dữ liệu hỏng thì dùng mặc định (form như trước khi có trang cài đặt). */
export async function readStoredContactForm(): Promise<ContactFormSettings> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, CONTACT_FORM_KEY) });
  if (!row) return DEFAULT_CONTACT_FORM;
  const parsed = ContactFormSettingsSchema.safeParse(row.value);
  if (!parsed.success) {
    console.error("[site] Cấu hình form đăng ký không hợp lệ, dùng mặc định:", parsed.error.issues[0]?.message);
    return DEFAULT_CONTACT_FORM;
  }
  return parsed.data;
}

/** Dùng cho website và lúc nhận form. Lỗi CSDL không làm hỏng trang: dùng mặc định. */
export const loadContactForm = cache(async (): Promise<ContactFormSettings> => {
  try {
    return await readStoredContactForm();
  } catch (err) {
    console.error("[site] Không đọc được cấu hình form đăng ký, dùng mặc định:", err);
    return DEFAULT_CONTACT_FORM;
  }
});

export async function getContactForm(lang: Lang, placement: FormPlacement) {
  return resolveContactForm(await loadContactForm(), lang, placement);
}
