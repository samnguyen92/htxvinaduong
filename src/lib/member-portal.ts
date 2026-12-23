import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CommissionStatus } from "@/db/schema";
import type { LeadStatus } from "./labels";
import { getReferralSettings } from "./members";
import { maskName } from "./members-shared";
import { maskPhone } from "./notify-groups";

/** Dịch vụ và sản phẩm đang hiện trên website, kèm % hoa hồng, để thành viên lấy link giới thiệu. */
export async function referralItems() {
  const [{ defaultRate }, services, products] = await Promise.all([
    getReferralSettings(),
    db
      .select({
        slug: schema.siteServices.slug,
        content: schema.siteServices.content,
        rate: schema.siteServices.commissionRate,
      })
      .from(schema.siteServices)
      .where(eq(schema.siteServices.published, true))
      .orderBy(asc(schema.siteServices.sortOrder), asc(schema.siteServices.createdAt)),
    db
      .select({
        slug: schema.products.slug,
        name: schema.products.name,
        price: schema.products.price,
        rate: schema.products.commissionRate,
        category: schema.productCategories.name,
      })
      .from(schema.products)
      .leftJoin(schema.productCategories, eq(schema.products.categoryId, schema.productCategories.id))
      .where(eq(schema.products.published, true))
      .orderBy(asc(schema.productCategories.sortOrder), asc(schema.products.sortOrder), asc(schema.products.name)),
  ]);
  return {
    defaultRate,
    services: services.map((s) => ({
      title: s.content.vi.title,
      summary: s.content.vi.summary,
      path: `/dich-vu/${s.slug}`,
      rate: s.rate ?? defaultRate,
    })),
    products: products.map((p) => ({
      title: p.name,
      category: p.category,
      price: p.price,
      path: `/san-pham/${p.slug}`,
      rate: p.rate ?? defaultRate,
    })),
  };
}

/** Khách thành viên đã giới thiệu (tên và số điện thoại đã che) kèm hoa hồng. */
export async function memberReferrals(memberId: string) {
  const l = schema.leads;
  const rows = await db
    .select({
      id: l.id,
      name: l.name,
      phone: l.phone,
      status: l.status,
      data: l.data,
      createdAt: l.createdAt,
      service: sql<string | null>`${schema.siteServices.content}->'vi'->>'title'`,
      product: schema.products.name,
      commissionAmount: schema.commissions.amount,
      commissionStatus: schema.commissions.status,
    })
    .from(l)
    .leftJoin(schema.siteServices, eq(l.serviceId, schema.siteServices.id))
    .leftJoin(schema.products, eq(l.productId, schema.products.id))
    .leftJoin(schema.commissions, eq(schema.commissions.leadId, l.id))
    .where(eq(l.referrerId, memberId))
    .orderBy(desc(l.createdAt))
    .limit(300);
  return rows.map((r) => ({
    id: r.id,
    customer: `${maskName(r.name)}${r.phone ? ` · ${maskPhone(r.phone)}` : ""}`,
    item: r.product ?? r.service ?? ((r.data as Record<string, string>)["Nhu cầu"] || "Tư vấn"),
    status: r.status as LeadStatus,
    commission: r.commissionAmount != null ? { amount: r.commissionAmount, status: r.commissionStatus as CommissionStatus } : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function memberCommissions(memberId: string) {
  const rows = await db
    .select()
    .from(schema.commissions)
    .where(eq(schema.commissions.memberId, memberId))
    .orderBy(desc(schema.commissions.createdAt))
    .limit(300);
  const totals: Record<CommissionStatus, number> = { pending: 0, approved: 0, paid: 0, cancelled: 0 };
  for (const r of rows) totals[r.status] += r.amount;
  return {
    totals,
    rows: rows.map((r) => ({
      id: r.id,
      title: r.title,
      baseAmount: r.baseAmount,
      rate: Number(r.rate),
      amount: r.amount,
      status: r.status,
      payoutRef: r.payoutRef,
      createdAt: r.createdAt.toISOString(),
      paidAt: r.paidAt?.toISOString() ?? null,
    })),
  };
}

/** Số thành viên đã mời (đăng ký bằng mã của mình). */
export async function invitedCount(memberId: string) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.members)
    .where(and(eq(schema.members.invitedById, memberId), eq(schema.members.status, "active")));
  return r?.n ?? 0;
}
