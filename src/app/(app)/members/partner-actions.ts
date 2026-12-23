"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { findActiveMemberByCode, syncCommission } from "@/lib/members";
import { normalizePhone } from "@/lib/members-shared";
import { REF_PARAM_RE, safeHttpUrl } from "@/lib/partners-shared";
import { slugify } from "@/lib/site/slug";
import type { ActionResult } from "./actions";

const Id = z.uuid();
const OptId = z.union([Id, z.literal("")]).transform((v) => v || null);
const Text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);
const Url = z
  .string()
  .trim()
  .transform((v, ctx) => safeHttpUrl(v) ?? (ctx.addIssue({ code: "custom", message: "Link phải bắt đầu bằng https://" }), z.NEVER));
const OptUrl = z.union([z.literal(""), Url]).transform((v) => v || null);
const Day = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).transform((v) => v || null);

function refresh() {
  revalidatePath("/members/partners");
  revalidatePath("/thanh-vien", "layout");
  revalidatePath("/doi-tac", "layout");
  // Menu website có mục "Đối tác" khi có đối tác đang hiện.
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

// ---------- Đối tác ----------

const PartnerInput = z.object({
  id: Id.optional(),
  name: z.string().trim().min(2, "Nhập tên đối tác").max(120),
  slug: z.string().trim().max(80),
  logoId: OptId,
  description: Text(3000),
  website: OptUrl,
  memberId: OptId,
  status: z.enum(["active", "hidden"]),
  sortOrder: z.number().int().min(-1000).max(1000),
  note: Text(2000),
});

export async function savePartner(input: z.input<typeof PartnerInput>): Promise<ActionResult> {
  await requireAdmin();
  const p = PartnerInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { id, ...v } = p.data;
  const slug = slugify(v.slug || v.name);
  if (!slug) return { ok: false, error: "Đường dẫn không hợp lệ" };
  const [dupSlug] = await db
    .select({ id: schema.partners.id })
    .from(schema.partners)
    .where(and(eq(schema.partners.slug, slug), id ? ne(schema.partners.id, id) : undefined));
  if (dupSlug) return { ok: false, error: "Đường dẫn này đã có đối tác khác dùng" };
  if (v.memberId) {
    const m = await db.query.members.findFirst({ where: eq(schema.members.id, v.memberId), columns: { type: true } });
    if (m?.type !== "partner") return { ok: false, error: "Chỉ gắn được thành viên loại Đối tác" };
    const [taken] = await db
      .select({ id: schema.partners.id })
      .from(schema.partners)
      .where(and(eq(schema.partners.memberId, v.memberId), id ? ne(schema.partners.id, id) : undefined));
    if (taken) return { ok: false, error: "Thành viên này đã gắn với đối tác khác" };
  }
  if (id) await db.update(schema.partners).set({ ...v, slug }).where(eq(schema.partners.id, id));
  else await db.insert(schema.partners).values({ ...v, slug });
  refresh();
  return { ok: true, message: id ? "Đã lưu đối tác" : "Đã tạo đối tác" };
}

export async function deletePartner(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.delete(schema.partners).where(eq(schema.partners.id, id));
  refresh();
  return { ok: true, message: "Đã xoá đối tác và các ưu đãi" };
}

// ---------- Ưu đãi ----------

const OfferInput = z
  .object({
    id: Id.optional(),
    partnerId: Id,
    title: z.string().trim().min(3, "Nhập tên ưu đãi").max(160),
    description: Text(2000),
    imageId: OptId,
    url: Url,
    couponCode: Text(40),
    discountText: Text(60),
    validFrom: Day,
    validTo: Day,
    refParam: z
      .string()
      .trim()
      .refine((v) => !v || REF_PARAM_RE.test(v), "Tên tham số chỉ gồm chữ, số, - và _")
      .transform((v) => v || null),
    commissionRate: z.number().min(0).max(100).nullable(),
    status: z.enum(["pending", "approved", "rejected", "hidden"]),
    sortOrder: z.number().int().min(-1000).max(1000),
  })
  .refine((v) => !v.validFrom || !v.validTo || v.validTo >= v.validFrom, { message: "Ngày kết thúc phải sau ngày bắt đầu" });

export async function saveOffer(input: z.input<typeof OfferInput>): Promise<ActionResult> {
  await requireAdmin();
  const p = OfferInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { id, ...v } = p.data;
  const values = { ...v, ...(v.status !== "rejected" ? { rejectReason: null } : {}) };
  if (id) await db.update(schema.partnerOffers).set(values).where(eq(schema.partnerOffers.id, id));
  else await db.insert(schema.partnerOffers).values(values);
  refresh();
  return { ok: true, message: id ? "Đã lưu ưu đãi" : "Đã tạo ưu đãi" };
}

export async function setOfferStatus(id: string, status: string, reason = ""): Promise<ActionResult> {
  await requireAdmin();
  const s = z.enum(["pending", "approved", "rejected", "hidden"]).safeParse(status);
  if (!Id.safeParse(id).success || !s.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  if (s.data === "rejected" && !reason.trim()) return { ok: false, error: "Nhập lý do từ chối để đối tác sửa" };
  await db
    .update(schema.partnerOffers)
    .set({ status: s.data, rejectReason: s.data === "rejected" ? reason.trim().slice(0, 500) : null })
    .where(eq(schema.partnerOffers.id, id));
  refresh();
  const msg = { approved: "Đã duyệt, ưu đãi đang hiện", rejected: "Đã từ chối", hidden: "Đã ẩn ưu đãi", pending: "Đã chuyển về chờ duyệt" };
  return { ok: true, message: msg[s.data] };
}

export async function deleteOffer(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!Id.safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  await db.delete(schema.partnerOffers).where(eq(schema.partnerOffers.id, id));
  refresh();
  return { ok: true, message: "Đã xoá ưu đãi" };
}

// ---------- Ghi nhận đơn qua ưu đãi (đối tác báo) ----------

const OrderInput = z.object({
  offerId: Id,
  refCode: z.string().trim().min(1, "Nhập mã thành viên giới thiệu"),
  customerName: Text(80),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => (v ? normalizePhone(v) : null)),
  orderValue: z.number().int().min(1, "Nhập giá trị đơn").max(1e12),
  note: Text(1000),
});

/** Tạo phiếu khách "Thành công" có người giới thiệu + giá trị đơn → hoa hồng chờ duyệt (theo % của ưu đãi). */
export async function recordPartnerOrder(input: z.input<typeof OrderInput>): Promise<ActionResult> {
  await requireAdmin();
  const p = OrderInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const d = p.data;
  const [offer] = await db
    .select({ title: schema.partnerOffers.title, partner: schema.partners.name })
    .from(schema.partnerOffers)
    .innerJoin(schema.partners, eq(schema.partnerOffers.partnerId, schema.partners.id))
    .where(eq(schema.partnerOffers.id, d.offerId));
  if (!offer) return { ok: false, error: "Không tìm thấy ưu đãi" };
  const referrer = await findActiveMemberByCode(d.refCode);
  if (!referrer) return { ok: false, error: "Mã thành viên không đúng hoặc thành viên không còn hoạt động" };
  if (d.customerPhone && d.customerPhone === referrer.phone) return { ok: false, error: "Thành viên không được tự giới thiệu chính mình" };
  const bot = await getDefaultBot();
  const [lead] = await db
    .insert(schema.leads)
    .values({
      botId: bot.id,
      type: "other",
      name: d.customerName,
      phone: d.customerPhone,
      status: "won",
      referrerId: referrer.id,
      offerId: d.offerId,
      orderValue: d.orderValue,
      note: d.note,
      data: { Nguồn: `Đối tác: ${offer.partner}`, "Ưu đãi": offer.title },
    })
    .returning({ id: schema.leads.id });
  await syncCommission(lead!.id);
  refresh();
  revalidatePath("/leads");
  revalidatePath("/members/commissions");
  return { ok: true, message: `Đã ghi nhận đơn, hoa hồng chờ duyệt cho ${referrer.name}` };
}
