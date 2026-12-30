"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getDefaultBot } from "@/lib/bots";
import { escapeHtml } from "@/lib/channels/telegram";
import { WEB_FORM_SOURCE } from "@/lib/lead-sources";
import { findActiveMemberByCode, readRefCookie } from "@/lib/members";
import { MEMBER_TYPE_LABELS } from "@/lib/members-shared";
import { maskPhone, sendGroupAlert } from "@/lib/notify-groups";
import { loadDriverPage } from "@/lib/site/driver-page";
import { CAR_OPTIONS, DRIVER_SIGNUP_NEED, EXPERIENCE_OPTIONS, LICENSE_OPTIONS, formatVndAmount } from "@/lib/site/driver-page-shared";
import type { ContactResult } from "./actions";

const Opt = (max: number) => z.string().trim().max(max).optional().default("");

const DriverSchema = z.object({
  name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(80),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.()-]/g, ""))
    .pipe(z.string().regex(/^(\+?84|0)\d{9,10}$/, "Số điện thoại chưa đúng")),
  birthYear: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => !v || (/^\d{4}$/.test(v) && +v >= 1940 && +v <= new Date().getFullYear() - 18), "Năm sinh chưa đúng"),
  area: Opt(80),
  license: z.enum(LICENSE_OPTIONS, { error: "Vui lòng chọn hạng bằng lái" }),
  experience: z.union([z.literal(""), z.enum(EXPERIENCE_OPTIONS)]).optional().default(""),
  car: z.enum(Object.keys(CAR_OPTIONS) as [keyof typeof CAR_OPTIONS], { error: "Vui lòng chọn bạn đã có xe chưa" }),
  carInfo: Opt(120),
  apps: z.array(z.string().max(40)).max(10).optional().default([]),
  agree: z.literal("on", { error: "Vui lòng xác nhận đã đọc yêu cầu hồ sơ và khoản đặt cọc" }),
  message: Opt(1000),
  /** Ô bẫy chống spam: người thật không điền. */
  website: z.string().max(0).optional().default(""),
  startedAt: z.coerce.number().optional(),
});

/** Form trang "Đăng ký tài xế" → khách tiềm năng (Khách tiềm năng) + báo nhóm "Tài xế đăng ký". */
export async function submitDriverSignup(input: Record<string, string | string[]>): Promise<ContactResult> {
  const parsed = DriverSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    if (issue.path[0] === "website") return { ok: true };
    return { ok: false, error: issue.message.startsWith("Invalid") ? "Thông tin chưa hợp lệ, vui lòng kiểm tra lại" : issue.message };
  }
  const d = parsed.data;
  if (d.startedAt && Date.now() - d.startedAt < 2000) return { ok: true };

  const page = await loadDriverPage();
  if (!page.enabled) return { ok: false, error: "Trang đăng ký đang tạm đóng, vui lòng gọi hotline" };
  // Chỉ nhận các app có trong danh sách của trang.
  const apps = d.apps.filter((a) => page.apps.includes(a));
  const phone = d.phone.replace(/^\+?84/, "0");

  // Bấm gửi nhiều lần: trong 10 phút, cùng số điện thoại từ website chỉ tạo một khách.
  const [recent] = await db
    .select({ id: schema.leads.id })
    .from(schema.leads)
    .where(
      and(
        eq(schema.leads.phone, phone),
        gt(schema.leads.createdAt, sql`now() - interval '10 minutes'`),
        sql`${schema.leads.data}->>'Nguồn' = ${WEB_FORM_SOURCE}`,
      ),
    )
    .limit(1);
  if (recent) return { ok: true };

  const referrer = await readRefCookie()
    .then((code) => findActiveMemberByCode(code))
    .then((m) => (m && m.phone !== phone ? m : null));
  const car = CAR_OPTIONS[d.car];
  const details: [string, string][] = [
    ["Năm sinh", d.birthYear],
    ["Khu vực", d.area],
    ["Bằng lái", d.license],
    ["Kinh nghiệm lái xe", d.experience],
    ["Xe", car.label],
    ["Thông tin xe", d.car === "own" ? d.carInfo : ""],
    ["Muốn chạy app", apps.join(", ")],
    ...(page.deposit > 0 ? ([["Đặt cọc", `Đã đọc, đồng ý đặt cọc ${formatVndAmount(page.deposit)}`]] as [string, string][]) : []),
  ].filter(([, v]) => v) as [string, string][];

  const bot = await getDefaultBot();
  await db.insert(schema.leads).values({
    botId: bot.id,
    type: car.intent,
    name: d.name,
    phone,
    referrerId: referrer?.id ?? null,
    data: {
      Nguồn: WEB_FORM_SOURCE,
      "Nhu cầu": DRIVER_SIGNUP_NEED,
      "Đăng ký từ trang": "Đăng ký tài xế",
      ...Object.fromEntries(details),
      ...(d.message ? { "Lời nhắn": d.message } : {}),
    },
  });
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  after(() =>
    sendGroupAlert({
      event: "driver_signup",
      intent: car.intent,
      channelType: "web",
      path: "/leads/drivers",
      buttonText: "Mở danh sách tài xế",
      render: ({ hidePhone }) =>
        [
          "🚖 <b>Tài xế đăng ký mới</b> · Website",
          `👤 ${escapeHtml(d.name)} · ${hidePhone ? maskPhone(phone) : phone}`,
          ...details.map(([k, v]) => `• ${escapeHtml(k)}: ${escapeHtml(v)}`),
          ...(referrer
            ? [`🤝 Giới thiệu bởi: ${escapeHtml(referrer.name)} (${referrer.refCode}, ${MEMBER_TYPE_LABELS[referrer.type]})`]
            : []),
          ...(d.message ? [`💬 “${escapeHtml(d.message)}”`] : []),
        ].join("\n"),
    }),
  );
  return { ok: true };
}
