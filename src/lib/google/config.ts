import "server-only";
import { cache } from "react";
import { createPrivateKey } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { decrypt, encrypt } from "@/lib/crypto";

/**
 * Cài đặt Google Analytics 4 và Search Console. Admin nhập trong Cài đặt → Google Analytics.
 * - measurementId (G-XXXX): gắn mã theo dõi lên website.
 * - propertyId + tài khoản dịch vụ: đọc số liệu GA4 về trang quản trị và bot Telegram.
 * - searchConsoleSite + tài khoản dịch vụ: đọc số liệu tìm kiếm Google.
 * Khoá riêng của tài khoản dịch vụ được mã hoá trước khi lưu.
 */
export const GOOGLE_KEY = "google";

export type ServiceAccount = { client_email: string; private_key: string };

type Stored = {
  measurementId?: string;
  propertyId?: string;
  searchConsoleSite?: string;
  /** JSON {client_email, private_key} đã mã hoá. */
  serviceAccount?: string;
  serviceAccountEmail?: string;
};

export const MEASUREMENT_ID_RE = /^G-[A-Z0-9]{4,20}$/;

export const GoogleSettingsSchema = z.object({
  measurementId: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.union([z.literal(""), z.string().regex(MEASUREMENT_ID_RE, "Mã đo lường GA4 có dạng G-XXXXXXXXXX")])),
  propertyId: z
    .string()
    .trim()
    .transform((v) => v.replace(/^properties\//, ""))
    .pipe(z.union([z.literal(""), z.string().regex(/^\d{6,14}$/, "Property ID GA4 là dãy số, ví dụ 412345678")])),
  searchConsoleSite: z
    .string()
    .trim()
    .transform((v) => (/^https?:\/\/[^/]+$/i.test(v) ? `${v}/` : v))
    .pipe(
      z.union([
        z.literal(""),
        z.string().regex(/^sc-domain:[a-z0-9.-]+$/i, "Nhập dạng sc-domain:tenmien.vn hoặc https://tenmien.vn/"),
        z.string().regex(/^https?:\/\/[^\s]+\/$/i, "Nhập dạng sc-domain:tenmien.vn hoặc https://tenmien.vn/"),
      ]),
    ),
});

/** Đọc và kiểm tra tệp JSON khoá tài khoản dịch vụ do Google Cloud tạo. */
export function parseServiceAccount(json: string): ServiceAccount {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    throw new Error("Khoá tài khoản dịch vụ phải là nội dung tệp JSON tải từ Google Cloud");
  }
  const o = v as Record<string, unknown>;
  if (o.type !== "service_account" || typeof o.client_email !== "string" || typeof o.private_key !== "string") {
    throw new Error("Tệp JSON không phải khoá tài khoản dịch vụ (thiếu client_email / private_key)");
  }
  try {
    createPrivateKey(o.private_key);
  } catch {
    throw new Error("private_key trong tệp JSON không hợp lệ");
  }
  return { client_email: o.client_email, private_key: o.private_key };
}

async function readStored(): Promise<Stored> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, GOOGLE_KEY) });
  return (row?.value as Stored | undefined) ?? {};
}

export async function saveGoogleSettings(patch: {
  measurementId: string;
  propertyId: string;
  searchConsoleSite: string;
  /** undefined = giữ khoá cũ, null = xoá. */
  serviceAccount?: ServiceAccount | null;
}) {
  const cur = await readStored();
  const value: Stored = {
    measurementId: patch.measurementId,
    propertyId: patch.propertyId,
    searchConsoleSite: patch.searchConsoleSite,
    serviceAccount: cur.serviceAccount,
    serviceAccountEmail: cur.serviceAccountEmail,
  };
  if (patch.serviceAccount === null) {
    delete value.serviceAccount;
    delete value.serviceAccountEmail;
  } else if (patch.serviceAccount) {
    value.serviceAccount = encrypt(JSON.stringify(patch.serviceAccount));
    value.serviceAccountEmail = patch.serviceAccount.client_email;
  }
  await db
    .insert(schema.settings)
    .values({ key: GOOGLE_KEY, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

/** Thông tin hiển thị trong trang cài đặt (không có khoá riêng). */
export async function getGooglePublic() {
  const s = await readStored();
  return {
    measurementId: s.measurementId ?? "",
    propertyId: s.propertyId ?? "",
    searchConsoleSite: s.searchConsoleSite ?? "",
    serviceAccountEmail: s.serviceAccount ? (s.serviceAccountEmail ?? "") : "",
  };
}

export type GoogleConfig = {
  propertyId: string;
  searchConsoleSite: string;
  serviceAccount: ServiceAccount | null;
  serviceAccountEmail: string;
};

/** Cấu hình để đọc số liệu. Khoá hỏng (ví dụ đổi ENCRYPTION_KEY) thì coi như chưa nhập. */
export async function getGoogleConfig(): Promise<GoogleConfig> {
  const s = await readStored();
  let sa: ServiceAccount | null = null;
  if (s.serviceAccount) {
    try {
      sa = JSON.parse(decrypt(s.serviceAccount)) as ServiceAccount;
    } catch (e) {
      console.error("[google] Không giải mã được khoá tài khoản dịch vụ:", e instanceof Error ? e.message : e);
    }
  }
  return {
    propertyId: s.propertyId ?? "",
    searchConsoleSite: s.searchConsoleSite ?? "",
    serviceAccount: sa,
    serviceAccountEmail: s.serviceAccountEmail ?? "",
  };
}

/** Mã đo lường GA4 cho website. Không để lỗi CSDL làm hỏng trang. */
export const getMeasurementId = cache(async (): Promise<string | null> => {
  try {
    const id = (await readStored()).measurementId ?? "";
    return MEASUREMENT_ID_RE.test(id) ? id : null;
  } catch (err) {
    console.error("[site] Không đọc được mã Google Analytics:", err);
    return null;
  }
});
