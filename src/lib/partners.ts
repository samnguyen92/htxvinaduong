import "server-only";
import { createHash } from "node:crypto";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { Member, PartnerOffer } from "@/db/schema";
import { todayVn } from "./member-services-shared";
import { findActiveMemberByCode, getSessionMember, readRefCookie } from "./members";
import { offerInPeriod } from "./partners-shared";

// ---------- Ai được xem mã coupon ----------

/**
 * Mã coupon chỉ hiện cho thành viên đang hoạt động (đã đăng nhập) và khách đến từ link giới thiệu của thành viên.
 * `refParam`: mã trên đường dẫn lần đầu (cookie vd_ref chỉ có từ lượt tải sau).
 */
export async function couponAccess(refParam?: string | string[]) {
  const me = await getSessionMember();
  if (me?.status === "active") return { allowed: true as const, member: me, referrer: null };
  const code = (typeof refParam === "string" ? refParam : null) ?? (await readRefCookie());
  const referrer = await findActiveMemberByCode(code);
  return { allowed: Boolean(referrer), member: null, referrer };
}

// ---------- Trang công khai ----------

type OfferRow = PartnerOffer & { partnerName: string; partnerSlug: string };

function offerView(o: OfferRow, showCoupon: boolean) {
  return {
    id: o.id,
    partnerName: o.partnerName,
    partnerSlug: o.partnerSlug,
    title: o.title,
    description: o.description,
    imageId: o.imageId,
    discountText: o.discountText,
    validTo: o.validTo,
    hasCoupon: Boolean(o.couponCode),
    // Không gửi mã cho trình duyệt khi khách chưa được xem.
    couponCode: showCoupon ? o.couponCode : null,
  };
}
export type OfferView = ReturnType<typeof offerView>;

async function liveOfferRows(where?: SQL) {
  const today = todayVn();
  const rows = await db
    .select({ offer: schema.partnerOffers, partnerName: schema.partners.name, partnerSlug: schema.partners.slug })
    .from(schema.partnerOffers)
    .innerJoin(schema.partners, eq(schema.partnerOffers.partnerId, schema.partners.id))
    .where(and(eq(schema.partnerOffers.status, "approved"), eq(schema.partners.status, "active"), where))
    .orderBy(asc(schema.partners.sortOrder), asc(schema.partnerOffers.sortOrder), desc(schema.partnerOffers.createdAt));
  return rows.map((r) => ({ ...r.offer, partnerName: r.partnerName, partnerSlug: r.partnerSlug })).filter((o) => offerInPeriod(o, today));
}

export async function publicPartners(showCoupon: boolean) {
  const [partners, offers] = await Promise.all([
    db
      .select({
        id: schema.partners.id,
        slug: schema.partners.slug,
        name: schema.partners.name,
        logoId: schema.partners.logoId,
        description: schema.partners.description,
      })
      .from(schema.partners)
      .where(eq(schema.partners.status, "active"))
      .orderBy(asc(schema.partners.sortOrder), asc(schema.partners.name)),
    liveOfferRows(),
  ]);
  return partners.map((p) => ({
    ...p,
    offers: offers.filter((o) => o.partnerId === p.id).map((o) => offerView(o, showCoupon)),
  }));
}

export async function publicPartner(slug: string, showCoupon: boolean) {
  const p = await db.query.partners.findFirst({ where: and(eq(schema.partners.slug, slug), eq(schema.partners.status, "active")) });
  if (!p) return null;
  const offers = await liveOfferRows(eq(schema.partnerOffers.partnerId, p.id));
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    logoId: p.logoId,
    description: p.description,
    website: p.website,
    offers: offers.map((o) => offerView(o, showCoupon)),
  };
}

/** Ưu đãi đang hiện để thành viên chia sẻ: kèm mã, % hoa hồng và lượt bấm từ khách thành viên giới thiệu. */
export async function offersForMember(memberId: string, defaultRate: number) {
  const rows = await liveOfferRows();
  const clicks = await clickCounts(
    rows.map((o) => o.id),
    { referrerId: memberId },
  );
  return rows.map((o) => ({
    ...offerView(o, true),
    rate: o.commissionRate ?? defaultRate,
    clicks: clicks.get(o.id) ?? { total: 0, last30: 0 },
  }));
}

// ---------- Lượt bấm ----------

export async function findLiveOffer(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [o] = await liveOfferRows(eq(schema.partnerOffers.id, id));
  return o ?? null;
}

/**
 * Ghi một lượt bấm (bỏ qua khi cùng khách đã bấm ưu đãi này trong 30 phút).
 * Trả về mã thành viên để gắn vào link đối tác: người giới thiệu, hoặc chính thành viên đang bấm.
 */
export async function recordClick(offer: PartnerOffer, request: Request) {
  const me = await getSessionMember();
  const viewer = me?.status === "active" ? me : null;
  const refCode = await readRefCookie();
  const ref = refCode ? await findActiveMemberByCode(refCode) : null;
  const referrer = ref && ref.id !== viewer?.id ? ref : null;

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim();
  const ua = request.headers.get("user-agent") ?? "";
  const visitor = createHash("sha256").update(`${ip}|${ua}|${viewer?.id ?? ""}`).digest("base64url").slice(0, 32);
  const since = new Date(Date.now() - 30 * 60_000);
  const [dup] = await db
    .select({ id: schema.offerClicks.id })
    .from(schema.offerClicks)
    .where(and(eq(schema.offerClicks.offerId, offer.id), eq(schema.offerClicks.visitor, visitor), gt(schema.offerClicks.createdAt, since)))
    .limit(1);
  if (!dup) {
    await db.insert(schema.offerClicks).values({ offerId: offer.id, referrerId: referrer?.id ?? null, viewerId: viewer?.id ?? null, visitor });
  }
  return referrer?.refCode ?? viewer?.refCode ?? null;
}

/** Lượt bấm theo ưu đãi: tổng và 30 ngày gần nhất. `by`: chỉ đếm khách do thành viên này giới thiệu. */
export async function clickCounts(offerIds: string[], by?: { referrerId: string }) {
  if (!offerIds.length) return new Map<string, { total: number; last30: number }>();
  const since = new Date(Date.now() - 30 * 864e5);
  const rows = await db
    .select({
      offerId: schema.offerClicks.offerId,
      total: count(),
      last30: sql<number>`count(*) filter (where ${schema.offerClicks.createdAt} > ${since.toISOString()}::timestamptz)::int`,
    })
    .from(schema.offerClicks)
    .where(and(inArray(schema.offerClicks.offerId, offerIds), by ? eq(schema.offerClicks.referrerId, by.referrerId) : undefined))
    .groupBy(schema.offerClicks.offerId);
  return new Map(rows.map((r) => [r.offerId, { total: r.total, last30: r.last30 }]));
}

// ---------- Thành viên là đối tác ----------

export async function partnerOfMember(member: Member) {
  if (member.type !== "partner") return null;
  return (await db.query.partners.findFirst({ where: eq(schema.partners.memberId, member.id) })) ?? null;
}

export async function partnerOffersForOwner(partnerId: string) {
  const offers = await db
    .select()
    .from(schema.partnerOffers)
    .where(eq(schema.partnerOffers.partnerId, partnerId))
    .orderBy(asc(schema.partnerOffers.sortOrder), desc(schema.partnerOffers.createdAt));
  const clicks = await clickCounts(offers.map((o) => o.id));
  return offers.map((o) => ({
    id: o.id,
    title: o.title,
    description: o.description,
    imageId: o.imageId,
    url: o.url,
    couponCode: o.couponCode,
    discountText: o.discountText,
    validFrom: o.validFrom,
    validTo: o.validTo,
    status: o.status,
    rejectReason: o.rejectReason,
    clicks: clicks.get(o.id) ?? { total: 0, last30: 0 },
  }));
}
export type OwnerOffer = Awaited<ReturnType<typeof partnerOffersForOwner>>[number];

// ---------- Quản trị ----------

export async function adminPartners() {
  const rows = await db
    .select({
      partner: schema.partners,
      memberName: schema.members.name,
      memberPhone: schema.members.phone,
      offers: sql<number>`(select count(*)::int from ${schema.partnerOffers} o where o.partner_id = ${schema.partners.id})`,
      pending: sql<number>`(select count(*)::int from ${schema.partnerOffers} o where o.partner_id = ${schema.partners.id} and o.status = 'pending')`,
    })
    .from(schema.partners)
    .leftJoin(schema.members, eq(schema.partners.memberId, schema.members.id))
    .orderBy(asc(schema.partners.sortOrder), asc(schema.partners.name));
  return rows.map(({ partner: p, ...r }) => ({
    ...r,
    id: p.id,
    slug: p.slug,
    name: p.name,
    logoId: p.logoId,
    description: p.description,
    website: p.website,
    memberId: p.memberId,
    status: p.status,
    sortOrder: p.sortOrder,
    note: p.note,
  }));
}
export type AdminPartner = Awaited<ReturnType<typeof adminPartners>>[number];

export const OfferFilter = z.object({
  status: z.enum(["pending", "approved", "rejected", "hidden", "all"]).catch("all"),
  partner: z.uuid().optional().catch(undefined),
});
export type OfferFilter = z.infer<typeof OfferFilter>;

export async function adminOffers(f: OfferFilter) {
  const where: SQL[] = [];
  if (f.status !== "all") where.push(eq(schema.partnerOffers.status, f.status));
  if (f.partner) where.push(eq(schema.partnerOffers.partnerId, f.partner));
  const rows = await db
    .select({ offer: schema.partnerOffers, partnerName: schema.partners.name, partnerSlug: schema.partners.slug })
    .from(schema.partnerOffers)
    .innerJoin(schema.partners, eq(schema.partnerOffers.partnerId, schema.partners.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(sql`${schema.partnerOffers.status} = 'pending' desc`, asc(schema.partners.name), desc(schema.partnerOffers.createdAt))
    .limit(500);
  const ids = rows.map((r) => r.offer.id);
  const [clicks, referred, orders] = await Promise.all([
    clickCounts(ids),
    // Khách do thành viên giới thiệu bấm, theo ưu đãi + thành viên (để ghi nhận đơn).
    ids.length
      ? db
          .select({
            offerId: schema.offerClicks.offerId,
            memberId: schema.members.id,
            name: schema.members.name,
            code: schema.members.refCode,
            n: count(),
          })
          .from(schema.offerClicks)
          .innerJoin(schema.members, eq(schema.offerClicks.referrerId, schema.members.id))
          .where(and(inArray(schema.offerClicks.offerId, ids), isNotNull(schema.offerClicks.referrerId)))
          .groupBy(schema.offerClicks.offerId, schema.members.id, schema.members.name, schema.members.refCode)
          .orderBy(desc(count()))
      : [],
    ids.length
      ? db
          .select({ offerId: schema.leads.offerId, n: count(), sum: sql<number>`coalesce(sum(${schema.leads.orderValue}), 0)::bigint` })
          .from(schema.leads)
          .where(and(inArray(schema.leads.offerId, ids), eq(schema.leads.status, "won")))
          .groupBy(schema.leads.offerId)
      : [],
  ]);
  return rows.map(({ offer: o, partnerName, partnerSlug }) => ({
    id: o.id,
    partnerId: o.partnerId,
    partnerName,
    partnerSlug,
    title: o.title,
    description: o.description,
    imageId: o.imageId,
    url: o.url,
    couponCode: o.couponCode,
    discountText: o.discountText,
    validFrom: o.validFrom,
    validTo: o.validTo,
    refParam: o.refParam,
    commissionRate: o.commissionRate,
    status: o.status,
    rejectReason: o.rejectReason,
    sortOrder: o.sortOrder,
    clicks: clicks.get(o.id) ?? { total: 0, last30: 0 },
    referrers: referred.filter((r) => r.offerId === o.id).map((r) => ({ memberId: r.memberId, name: r.name, code: r.code, n: r.n })),
    orders: orders.find((x) => x.offerId === o.id) ?? { n: 0, sum: 0 },
  }));
}
export type AdminOffer = Awaited<ReturnType<typeof adminOffers>>[number];

export async function offerCounts() {
  const [r] = await db
    .select({
      pending: sql<number>`count(*) filter (where status = 'pending')::int`,
      approved: sql<number>`count(*) filter (where status = 'approved')::int`,
    })
    .from(schema.partnerOffers);
  return r ?? { pending: 0, approved: 0 };
}

/** Thành viên loại "Đối tác" để gắn với đối tác (chưa gắn với đối tác khác, trừ `keep`). */
export async function partnerMemberOptions(keep?: string | null) {
  return db
    .select({ id: schema.members.id, name: schema.members.name, phone: schema.members.phone, status: schema.members.status })
    .from(schema.members)
    .leftJoin(schema.partners, eq(schema.partners.memberId, schema.members.id))
    .where(
      and(
        eq(schema.members.type, "partner"),
        or(sql`${schema.partners.id} is null`, keep ? eq(schema.members.id, keep) : sql`false`),
      ),
    )
    .orderBy(asc(schema.members.name));
}
