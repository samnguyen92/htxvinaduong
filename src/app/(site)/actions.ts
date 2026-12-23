"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getDefaultBot } from "@/lib/bots";
import { isLang } from "@/lib/lang";
import { escapeHtml } from "@/lib/channels/telegram";
import { WEB_FORM_SOURCE } from "@/lib/lead-sources";
import { findActiveMemberByCode, readRefCookie } from "@/lib/members";
import { MEMBER_TYPE_LABELS } from "@/lib/members-shared";
import { maskPhone, sendGroupAlert } from "@/lib/notify-groups";
import { loadContactForm } from "@/lib/site/contact-form";
import { NEED_INTENTS, type NeedIntent } from "@/lib/site/contact-form-shared";
import { getServiceById } from "@/lib/site/catalog";
import { formatPrice } from "@/lib/site/catalog-shared";
import { t } from "./_components/dict";

export type ContactResult = { ok: true } | { ok: false; error: string };

const NEED_LABELS = {
  driver_rent: "Thuê xe (tài xế)",
  owner_join: "Gia nhập hợp tác xã (chủ xe)",
  company_rent: "Doanh nghiệp thuê xe",
  other: "Khác",
} as const;

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.()-]/g, ""))
    .pipe(z.string().regex(/^(\+?84|0)\d{9,10}$/)),
  /** Mã lựa chọn ở ô "Bạn cần" (Website → Form đăng ký), hoặc nhóm khách khi form đặt trong trang dịch vụ / sản phẩm. */
  need: z.string().regex(/^[a-z0-9_]{2,24}$/),
  placement: z.enum(["contact", "service", "product"]).optional().default("contact"),
  message: z.string().trim().max(1000).optional().default(""),
  service: z.string().max(80).optional().default(""),
  product: z.string().max(120).optional().default(""),
  /** Ô ẩn chống spam: người thật không điền. */
  website: z.string().max(0).optional().default(""),
  /** Thời điểm mở form (ms); gửi trong vòng 2 giây coi là bot. */
  startedAt: z.coerce.number().optional(),
});

/** Form liên hệ / đăng ký tư vấn trên website → tạo khách tiềm năng (mục Khách tiềm năng). */
export async function submitContact(input: Record<string, string>): Promise<ContactResult> {
  const lang = isLang(input.lang) ? input.lang : "vi";
  const parsed = ContactSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]!.path[0];
    // Không tiết lộ cho bot biết vì sao bị chặn.
    if (field === "website") return { ok: true };
    const errors = t(lang).form.errors;
    const error = field === "name" || field === "phone" || field === "message" ? errors[field] : errors.other;
    return { ok: false, error };
  }
  const d = parsed.data;
  if (d.startedAt && Date.now() - d.startedAt < 2000) return { ok: true };

  // Lựa chọn "Bạn cần" và các ô hỏi thêm theo cấu hình form hiện tại.
  const settings = await loadContactForm();
  const option = settings.needs.find((n) => n.enabled && n.id === d.need);
  const builtIn = (NEED_INTENTS as readonly string[]).includes(d.need) ? (d.need as NeedIntent) : undefined;
  if (!option && !builtIn) return { ok: false, error: t(lang).form.errors.other };
  const intent: NeedIntent = option?.intent ?? builtIn!;
  const needLabel = option?.label.vi ?? NEED_LABELS[builtIn!];
  const extras: [string, string][] = [];
  for (const f of settings.fields) {
    if (!f.enabled || (f.scope === "contact" && d.placement !== "contact")) continue;
    const value = String(input[`x_${f.id}`] ?? "").trim().slice(0, 300);
    const label = (lang === "en" && f.label.en) || f.label.vi;
    if (!value) {
      if (f.required) return { ok: false, error: t(lang).form.errors.required(label) };
      continue;
    }
    if (f.kind === "select" && !f.options.includes(value)) return { ok: false, error: t(lang).form.errors.other };
    extras.push([f.label.vi, value]);
  }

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

  const [service, serviceRow, product, referrer] = await Promise.all([
    d.service ? getServiceById(d.service) : undefined,
    d.service
      ? db.query.siteServices.findFirst({ where: eq(schema.siteServices.slug, d.service), columns: { id: true } })
      : undefined,
    d.product
      ? db
          .select({ id: schema.products.id, name: schema.products.name, price: schema.products.price })
          .from(schema.products)
          .where(and(eq(schema.products.slug, d.product), eq(schema.products.published, true)))
          .limit(1)
          .then((r) => r[0])
      : undefined,
    // Khách đến từ link giới thiệu của thành viên (cookie 30 ngày). Không tính khi thành viên tự đăng ký cho mình.
    readRefCookie()
      .then((code) => findActiveMemberByCode(code))
      .then((m) => (m && m.phone !== phone ? m : null)),
  ]);
  const productLabel = product ? `${product.name}${product.price != null ? ` (${formatPrice(product.price)})` : ""}` : null;
  const bot = await getDefaultBot();
  await db.insert(schema.leads).values({
    botId: bot.id,
    type: intent,
    name: d.name,
    phone,
    referrerId: referrer?.id ?? null,
    serviceId: serviceRow?.id ?? null,
    productId: product?.id ?? null,
    data: {
      Nguồn: WEB_FORM_SOURCE,
      "Nhu cầu": productLabel ? "Mua sản phẩm" : needLabel,
      ...(service ? { "Đăng ký từ trang": service.title } : {}),
      ...(productLabel ? { "Sản phẩm quan tâm": productLabel } : {}),
      ...Object.fromEntries(extras),
      ...(d.message ? { "Lời nhắn": d.message } : {}),
      ...(lang === "en" ? { "Ngôn ngữ": "Tiếng Anh (đăng ký từ website tiếng Anh)" } : {}),
    },
  });
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  // Báo vào các nhóm nhận "Đăng ký tư vấn trên website" sau khi đã trả lời khách.
  after(() =>
    sendGroupAlert({
      event: "web_lead",
      intent,
      channelType: "web",
      path: "/leads",
      buttonText: "Mở Khách tiềm năng",
      render: ({ hidePhone }) =>
        [
          "📝 <b>Đăng ký tư vấn mới</b> · Website",
          `👤 ${escapeHtml(d.name)} · ${hidePhone ? maskPhone(phone) : phone}`,
          productLabel ? `🛒 Sản phẩm: ${escapeHtml(productLabel)}` : `🏷 ${escapeHtml(needLabel)}`,
          ...extras.map(([k, v]) => `• ${escapeHtml(k)}: ${escapeHtml(v)}`),
          ...(service ? [`📄 Từ trang: ${escapeHtml(service.title)}`] : []),
          ...(referrer
            ? [
                `🤝 Giới thiệu bởi: ${escapeHtml(referrer.name)} (${referrer.refCode}, ${MEMBER_TYPE_LABELS[referrer.type]})`,
              ]
            : []),
          ...(d.message ? [`💬 “${escapeHtml(d.message)}”`] : []),
          ...(lang === "en" ? ["🌐 Khách đăng ký từ website tiếng Anh"] : []),
        ].join("\n"),
    }),
  );
  return { ok: true };
}
