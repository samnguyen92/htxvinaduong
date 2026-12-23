import "server-only";
import { randomInt } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { sealData, unsealData } from "iron-session";
import { z } from "zod";
import { db, schema } from "@/db";
import type { Member } from "@/db/schema";
import {
  REF_CODE_CHARS,
  REF_CODE_RE,
  REF_COOKIE,
  REF_COOKIE_DAYS,
  commissionAmount,
  maskName,
} from "./members-shared";
import { maskPhone } from "./notify-groups";

// ---------- Phiên đăng nhập của thành viên (tách với phiên nhân viên `vd_session`) ----------

export const MEMBER_COOKIE = "vd_member";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 ngày

type MemberSession = { memberId: string; expiresAt: number };

function password() {
  const p = process.env.SESSION_PASSWORD;
  if (!p || p.length < 32) throw new Error("SESSION_PASSWORD phải dài ít nhất 32 ký tự");
  return p;
}

export async function createMemberSession(memberId: string) {
  const expiresAt = Date.now() + MAX_AGE * 1000;
  const sealed = await sealData({ memberId, expiresAt } satisfies MemberSession, { password: password(), ttl: MAX_AGE });
  (await cookies()).set(MEMBER_COOKIE, sealed, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function deleteMemberSession() {
  (await cookies()).delete(MEMBER_COOKIE);
}

/** Thành viên đang đăng nhập (mọi trạng thái), hoặc null. */
export const getSessionMember = cache(async (): Promise<Member | null> => {
  const raw = (await cookies()).get(MEMBER_COOKIE)?.value;
  if (!raw) return null;
  try {
    const s = await unsealData<Partial<MemberSession>>(raw, { password: password(), ttl: MAX_AGE });
    if (!s.memberId || !s.expiresAt || s.expiresAt < Date.now()) return null;
    return (await db.query.members.findFirst({ where: eq(schema.members.id, s.memberId) })) ?? null;
  } catch {
    return null;
  }
});

/** Bắt buộc thành viên đã được duyệt. Chưa đăng nhập → trang đăng nhập; chưa duyệt / bị khoá → trang chờ. */
export async function requireActiveMember(): Promise<Member> {
  const m = await getSessionMember();
  if (!m) redirect("/thanh-vien/dang-nhap");
  if (m.status !== "active") redirect("/thanh-vien/cho-duyet");
  return m;
}

// ---------- Mã giới thiệu ----------

export async function generateRefCode(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const code = Array.from({ length: 6 }, () => REF_CODE_CHARS[randomInt(REF_CODE_CHARS.length)]).join("");
    const taken = await db.query.members.findFirst({ where: eq(schema.members.refCode, code), columns: { id: true } });
    if (!taken) return code;
  }
  throw new Error("Không tạo được mã giới thiệu");
}

/** Thành viên đang hoạt động có mã giới thiệu này. */
export async function findActiveMemberByCode(code: string | undefined | null) {
  const c = code?.trim().toUpperCase();
  if (!c || !REF_CODE_RE.test(c)) return null;
  return (
    (await db.query.members.findFirst({
      where: and(eq(schema.members.refCode, c), eq(schema.members.status, "active")),
      columns: { id: true, name: true, phone: true, refCode: true, type: true },
    })) ?? null
  );
}

/** Mã giới thiệu đã lưu trong cookie (khách bấm link `?ref=` trong 30 ngày qua). */
export async function readRefCookie() {
  const v = (await cookies()).get(REF_COOKIE)?.value?.toUpperCase();
  return v && REF_CODE_RE.test(v) ? v : null;
}

/**
 * Người giới thiệu của khách chat trên website: mã lưu trong contacts.metadata khi khách đến từ link `?ref=`
 * (còn trong 30 ngày). Bỏ qua khi thành viên tự chat cho chính mình (trùng số điện thoại).
 */
export async function referrerFromContact(contactId: string | null, leadPhone: string | null) {
  if (!contactId) return null;
  const c = await db.query.contacts.findFirst({ where: eq(schema.contacts.id, contactId), columns: { metadata: true } });
  const meta = (c?.metadata ?? {}) as { ref?: unknown; refAt?: unknown };
  if (typeof meta.ref !== "string") return null;
  const at = typeof meta.refAt === "string" ? Date.parse(meta.refAt) : NaN;
  if (!Number.isFinite(at) || Date.now() - at > REF_COOKIE_DAYS * 24 * 60 * 60 * 1000) return null;
  const m = await findActiveMemberByCode(meta.ref);
  if (!m || (leadPhone && m.phone === leadPhone)) return null;
  return m.id;
}

// ---------- Tỷ lệ hoa hồng ----------

export const REFERRAL_SETTINGS_KEY = "referral";
export const ReferralSettingsSchema = z.object({
  /** % mặc định khi dịch vụ / sản phẩm chưa đặt riêng. */
  defaultRate: z.number().min(0).max(100),
});
export type ReferralSettings = z.infer<typeof ReferralSettingsSchema>;
const DEFAULT_REFERRAL: ReferralSettings = { defaultRate: 5 };

export async function getReferralSettings(): Promise<ReferralSettings> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, REFERRAL_SETTINGS_KEY) });
  const parsed = ReferralSettingsSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : DEFAULT_REFERRAL;
}

/** % áp cho một phiếu khách: sản phẩm → dịch vụ → mặc định. */
async function rateForLead(lead: { productId: string | null; serviceId: string | null; offerId: string | null }) {
  // Đơn qua ưu đãi đối tác: % của ưu đãi, trống thì % mặc định.
  if (lead.offerId) {
    const [o] = await db
      .select({ rate: schema.partnerOffers.commissionRate, title: schema.partnerOffers.title, partner: schema.partners.name })
      .from(schema.partnerOffers)
      .innerJoin(schema.partners, eq(schema.partnerOffers.partnerId, schema.partners.id))
      .where(eq(schema.partnerOffers.id, lead.offerId));
    if (o) return { rate: o.rate ?? (await getReferralSettings()).defaultRate, item: `${o.partner}: ${o.title}` };
  }
  if (lead.productId) {
    const p = await db.query.products.findFirst({
      where: eq(schema.products.id, lead.productId),
      columns: { commissionRate: true, name: true },
    });
    if (p?.commissionRate != null) return { rate: p.commissionRate, item: p.name };
    if (p) return { rate: (await getReferralSettings()).defaultRate, item: p.name };
  }
  if (lead.serviceId) {
    const s = await db.query.siteServices.findFirst({
      where: eq(schema.siteServices.id, lead.serviceId),
      columns: { commissionRate: true, content: true },
    });
    if (s) return { rate: s.commissionRate ?? (await getReferralSettings()).defaultRate, item: s.content.vi.title };
  }
  return { rate: (await getReferralSettings()).defaultRate, item: null };
}

/**
 * Đồng bộ hoa hồng với phiếu khách sau mỗi lần nhân viên sửa phiếu:
 * - Thành công + có người giới thiệu + có giá trị đơn → tạo khoản "Chờ duyệt" (hoặc cập nhật khoản đang chờ duyệt).
 * - Không còn đủ điều kiện → huỷ khoản đang chờ duyệt.
 * Khoản đã duyệt / đã chi trả không bị đổi tự động; quản trị viên xử lý ở mục Hoa hồng.
 */
export async function syncCommission(leadId: string) {
  const lead = await db.query.leads.findFirst({ where: eq(schema.leads.id, leadId) });
  if (!lead) return;
  const existing = await db.query.commissions.findFirst({ where: eq(schema.commissions.leadId, leadId) });
  const eligible = lead.status === "won" && lead.referrerId && lead.orderValue && lead.orderValue > 0;

  if (!eligible) {
    if (existing?.status === "pending") {
      await db
        .update(schema.commissions)
        .set({ status: "cancelled", note: "Tự huỷ: phiếu khách không còn ở trạng thái Thành công / không có giá trị đơn" })
        .where(eq(schema.commissions.id, existing.id));
    }
    return;
  }
  if (existing && existing.status !== "pending" && existing.status !== "cancelled") return;

  const { rate: defaultRate, item } = await rateForLead(lead);
  // Đang chờ duyệt và quản trị viên đã sửa % → giữ % đó.
  const rate = existing?.status === "pending" ? Number(existing.rate) : defaultRate;
  const title = [item ?? "Khách giới thiệu", `${maskName(lead.name)}${lead.phone ? ` · ${maskPhone(lead.phone)}` : ""}`].join(" — ");
  const values = {
    memberId: lead.referrerId!,
    title,
    baseAmount: lead.orderValue!,
    rate,
    amount: commissionAmount(lead.orderValue!, rate),
  };
  if (existing) {
    await db
      .update(schema.commissions)
      .set({ ...values, status: "pending", note: existing.status === "cancelled" ? null : existing.note })
      .where(eq(schema.commissions.id, existing.id));
  } else {
    await db.insert(schema.commissions).values({ ...values, leadId });
  }
}
