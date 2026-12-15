"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { GoogleSettingsSchema, parseServiceAccount, saveGoogleSettings, type ServiceAccount } from "@/lib/google/config";
import { testGoogleConnection } from "@/lib/website-stats";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export async function saveGoogle(_prev: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = GoogleSettingsSchema.safeParse({
    measurementId: fd.get("measurementId") ?? "",
    propertyId: fd.get("propertyId") ?? "",
    searchConsoleSite: fd.get("searchConsoleSite") ?? "",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };

  let serviceAccount: ServiceAccount | null | undefined;
  const json = String(fd.get("serviceAccount") ?? "").trim();
  if (fd.get("removeServiceAccount") === "on") serviceAccount = null;
  else if (json) {
    try {
      serviceAccount = parseServiceAccount(json);
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Khoá không hợp lệ" };
    }
  }

  await saveGoogleSettings({ ...parsed.data, serviceAccount });
  // Mã theo dõi nằm trong khung chung của website.
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu cài đặt Google" };
}

export async function testGoogle(): Promise<{ ok: boolean; ga: string; sc: string }> {
  await requireAdmin();
  return testGoogleConnection();
}
