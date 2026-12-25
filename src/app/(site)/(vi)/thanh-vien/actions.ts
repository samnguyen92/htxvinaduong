"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, schema } from "@/db";
import { escapeHtml } from "@/lib/channels/telegram";
import {
  createMemberSession,
  deleteMemberSession,
  findActiveMemberByCode,
  generateRefCode,
  getSessionMember,
  readRefCookie,
  requireActiveMember,
} from "@/lib/members";
import { MEMBER_TYPES, MEMBER_TYPE_LABELS, VN_PHONE_RE, normalizePhone } from "@/lib/members-shared";
import { saveUploadedImage } from "@/lib/media-upload";
import { createMemberLinkCode, unlinkMemberNotify } from "@/lib/member-notify";
import { partnerOfMember } from "@/lib/partners";
import { safeHttpUrl } from "@/lib/partners-shared";
import { maskPhone, sendGroupAlert } from "@/lib/notify-groups";

export type FormState = { error?: string; ok?: string } | undefined;

// Hash giả để thời gian phản hồi như nhau dù số điện thoại có tồn tại hay không.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const Phone = z
  .string()
  .trim()
  .transform(normalizePhone)
  .pipe(z.string().regex(VN_PHONE_RE, "Số điện thoại chưa đúng"));
const Password = z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự").max(72, "Mật khẩu tối đa 72 ký tự");

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(80),
  phone: Phone,
  password: Password,
  type: z.enum(MEMBER_TYPES, { error: "Vui lòng chọn bạn là ai" }),
  email: z.union([z.literal(""), z.email("Email không hợp lệ")]).optional().default(""),
  invite: z.string().trim().max(10).optional().default(""),
  agree: z.literal("on", { error: "Vui lòng đồng ý điều khoản chương trình thành viên" }),
  website: z.string().max(0).optional().default(""),
});

function fields(fd: FormData) {
  return Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
}

export async function registerMember(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = RegisterSchema.safeParse(fields(fd));
  if (!parsed.success) {
    if (parsed.error.issues[0]?.path[0] === "website") redirect("/thanh-vien/cho-duyet");
    return { error: parsed.error.issues[0]?.message };
  }
  const d = parsed.data;
  const exists = await db.query.members.findFirst({ where: eq(schema.members.phone, d.phone), columns: { id: true } });
  if (exists) return { error: "Số điện thoại này đã đăng ký. Vui lòng đăng nhập." };

  const inviter = await findActiveMemberByCode(d.invite || (await readRefCookie()));
  const [m] = await db
    .insert(schema.members)
    .values({
      name: d.name,
      phone: d.phone,
      passwordHash: await bcrypt.hash(d.password, 10),
      type: d.type,
      email: d.email || null,
      refCode: await generateRefCode(),
      invitedById: inviter?.id ?? null,
    })
    .returning({ id: schema.members.id });
  await createMemberSession(m!.id);

  after(() =>
    sendGroupAlert({
      event: "member_signup",
      intent: "other",
      channelType: "web",
      path: "/members?status=pending",
      buttonText: "Duyệt thành viên",
      render: ({ hidePhone }) =>
        [
          "🪪 <b>Thành viên mới đăng ký</b> · chờ duyệt",
          `👤 ${escapeHtml(d.name)} · ${hidePhone ? maskPhone(d.phone) : d.phone}`,
          `🏷 ${MEMBER_TYPE_LABELS[d.type]}`,
          ...(inviter ? [`🤝 Được mời bởi: ${escapeHtml(inviter.name)} (${inviter.refCode})`] : []),
        ].join("\n"),
    }),
  );
  redirect("/thanh-vien/cho-duyet");
}

const LoginSchema = z.object({ phone: Phone, password: z.string().min(1, "Vui lòng nhập mật khẩu") });

export async function loginMember(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = LoginSchema.safeParse(fields(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const m = await db.query.members.findFirst({ where: eq(schema.members.phone, parsed.data.phone) });
  const ok = await bcrypt.compare(parsed.data.password, m?.passwordHash ?? DUMMY_HASH);
  if (!m || !ok) return { error: "Số điện thoại hoặc mật khẩu không đúng" };
  await db.update(schema.members).set({ lastLoginAt: new Date() }).where(eq(schema.members.id, m.id));
  await createMemberSession(m.id);
  redirect(m.status === "active" ? "/thanh-vien" : "/thanh-vien/cho-duyet");
}

export async function logoutMember() {
  await deleteMemberSession();
  redirect("/thanh-vien/dang-nhap");
}

const ProfileSchema = z.object({
  name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(80),
  email: z.union([z.literal(""), z.email("Email không hợp lệ")]),
  idNumber: z
    .string()
    .trim()
    .max(20)
    .refine((v) => !v || /^\d{9,13}$/.test(v), "CCCD / mã số thuế chỉ gồm 9–13 chữ số"),
  bankName: z.string().trim().max(80),
  bankAccount: z
    .string()
    .trim()
    .max(30)
    .refine((v) => !v || /^[0-9 ]{6,30}$/.test(v), "Số tài khoản chỉ gồm chữ số"),
  bankHolder: z.string().trim().max(80),
});

export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireActiveMember();
  const parsed = ProfileSchema.safeParse(fields(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const v = parsed.data;
  await db
    .update(schema.members)
    .set({
      name: v.name,
      email: v.email || null,
      idNumber: v.idNumber || null,
      bankName: v.bankName || null,
      bankAccount: v.bankAccount.replace(/\s/g, "") || null,
      bankHolder: v.bankHolder.toUpperCase() || null,
    })
    .where(eq(schema.members.id, me.id));
  return { ok: "Đã lưu thông tin" };
}

const PasswordSchema = z
  .object({ current: z.string().min(1, "Nhập mật khẩu hiện tại"), next: Password, confirm: z.string() })
  .refine((v) => v.next === v.confirm, { message: "Mật khẩu nhập lại không khớp" });

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await getSessionMember();
  if (!me) redirect("/thanh-vien/dang-nhap");
  const parsed = PasswordSchema.safeParse(fields(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (!(await bcrypt.compare(parsed.data.current, me.passwordHash))) return { error: "Mật khẩu hiện tại không đúng" };
  await db
    .update(schema.members)
    .set({ passwordHash: await bcrypt.hash(parsed.data.next, 10) })
    .where(eq(schema.members.id, me.id));
  return { ok: "Đã đổi mật khẩu" };
}

// ---------- Chuyến đi: tài xế nhận / từ chối / hoàn thành ----------

export type TripActionResult = { ok: true; message: string } | { ok: false; error: string };

const TripAction = z.object({
  id: z.uuid(),
  action: z.enum(["accept", "decline", "complete"]),
  reason: z.string().trim().max(300).optional(),
});

export async function respondTrip(input: z.input<typeof TripAction>): Promise<TripActionResult> {
  const me = await requireActiveMember();
  const p = TripAction.safeParse(input);
  if (!p.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const { id, action, reason } = p.data;
  if (action === "decline" && !reason) return { ok: false, error: "Vui lòng ghi lý do từ chối" };
  // Chỉ chuyển trạng thái hợp lệ, và chỉ chuyến được giao cho chính mình.
  const from = { accept: ["assigned"], decline: ["assigned", "accepted"], complete: ["accepted"] } as const;
  const now = new Date();
  const [t] = await db
    .update(schema.trips)
    .set(
      action === "accept"
        ? { status: "accepted", acceptedAt: now }
        : action === "decline"
          ? { status: "declined", declineReason: reason, acceptedAt: null }
          : { status: "completed", completedAt: now },
    )
    .where(
      and(eq(schema.trips.id, id), eq(schema.trips.memberId, me.id), inArray(schema.trips.status, [...from[action]])),
    )
    .returning();
  if (!t) return { ok: false, error: "Chuyến đã thay đổi, vui lòng tải lại trang" };
  revalidatePath("/thanh-vien", "layout");
  revalidatePath("/members/trips");

  const head = { accept: "✅ <b>Tài xế đã nhận chuyến</b>", decline: "⛔ <b>Tài xế từ chối chuyến</b>", complete: "🏁 <b>Tài xế đã hoàn thành chuyến</b>" };
  after(() =>
    sendGroupAlert({
      event: "trip_update",
      intent: "other",
      channelType: "web",
      path: `/members/trips?q=${t.code}&status=all`,
      buttonText: "Xem chuyến",
      render: () =>
        [
          `${head[action]} · ${t.code}`,
          `🚗 ${escapeHtml(me.name)} (${me.refCode})`,
          `📍 ${escapeHtml(t.pickup)} → ${escapeHtml(t.dropoff)}`,
          `🕒 ${t.pickupAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" })}`,
          ...(action === "decline" ? [`💬 Lý do: ${escapeHtml(reason!)}`, "👉 Cần giao lại cho tài xế khác"] : []),
        ].join("\n"),
    }),
  );
  const msg = { accept: "Đã nhận chuyến", decline: "Đã từ chối chuyến", complete: "Đã hoàn thành chuyến" };
  return { ok: true, message: msg[action] };
}

// ---------- Nhận báo chuyến đi qua bot Zalo / Telegram ----------

export async function startNotifyLink(): Promise<{ ok: true; code: string; expiresAt: number } | { ok: false; error: string }> {
  const me = await requireActiveMember();
  const c = await createMemberLinkCode(me.id);
  return { ok: true, code: c.code, expiresAt: c.expiresAt };
}

export async function stopNotify(): Promise<TripActionResult> {
  const me = await requireActiveMember();
  await unlinkMemberNotify(me.id);
  revalidatePath("/thanh-vien", "layout");
  return { ok: true, message: "Đã tắt nhận báo" };
}

// ---------- Đối tác tự đăng ưu đãi (chờ quản trị duyệt) ----------

async function requireOwnPartner() {
  const me = await requireActiveMember();
  const partner = await partnerOfMember(me);
  if (!partner) throw new Error("Tài khoản chưa được gắn với đối tác");
  return { me, partner };
}

export async function uploadPartnerImage(fd: FormData): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const { partner } = await requireOwnPartner().catch(() => ({ partner: null }));
  if (!partner) return { ok: false, error: "Tài khoản chưa được gắn với đối tác" };
  return saveUploadedImage(fd, null);
}

const Day = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).transform((v) => v || null);
const OwnOffer = z
  .object({
    id: z.uuid().optional(),
    title: z.string().trim().min(3, "Nhập tên ưu đãi").max(160),
    description: z.string().trim().max(2000).transform((v) => v || null),
    imageId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
    url: z
      .string()
      .trim()
      .transform((v, ctx) => safeHttpUrl(v) ?? (ctx.addIssue({ code: "custom", message: "Link phải bắt đầu bằng https://" }), z.NEVER)),
    couponCode: z.string().trim().max(40).transform((v) => v || null),
    discountText: z.string().trim().max(60).transform((v) => v || null),
    validFrom: Day,
    validTo: Day,
  })
  .refine((v) => !v.validFrom || !v.validTo || v.validTo >= v.validFrom, { message: "Ngày kết thúc phải sau ngày bắt đầu" });

export async function saveOwnOffer(input: z.input<typeof OwnOffer>): Promise<TripActionResult> {
  const own = await requireOwnPartner().catch(() => null);
  if (!own) return { ok: false, error: "Tài khoản chưa được gắn với đối tác" };
  const p = OwnOffer.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
  const { id, ...v } = p.data;
  // Mỗi lần đối tác sửa, ưu đãi chờ duyệt lại (ẩn khỏi website cho tới khi được duyệt).
  const values = { ...v, status: "pending" as const, rejectReason: null };
  let title = v.title;
  if (id) {
    const [row] = await db
      .update(schema.partnerOffers)
      .set(values)
      .where(and(eq(schema.partnerOffers.id, id), eq(schema.partnerOffers.partnerId, own.partner.id)))
      .returning({ title: schema.partnerOffers.title });
    if (!row) return { ok: false, error: "Không tìm thấy ưu đãi" };
    title = row.title;
  } else {
    await db.insert(schema.partnerOffers).values({ ...values, partnerId: own.partner.id });
  }
  revalidatePath("/thanh-vien/doi-tac");
  revalidatePath("/members/partners");
  revalidatePath("/doi-tac", "layout");
  after(() =>
    sendGroupAlert({
      event: "partner_offer",
      intent: "other",
      channelType: "web",
      path: "/members/partners?status=pending",
      buttonText: "Duyệt ưu đãi",
      render: () =>
        [
          `🏷 <b>Đối tác ${id ? "sửa" : "gửi"} ưu đãi</b> · chờ duyệt`,
          `🤝 ${escapeHtml(own.partner.name)}`,
          `📝 ${escapeHtml(title)}`,
        ].join("\n"),
    }),
  );
  return { ok: true, message: "Đã gửi, ưu đãi sẽ hiện sau khi HTX duyệt" };
}

export async function setOwnOfferHidden(id: string, hidden: boolean): Promise<TripActionResult> {
  const own = await requireOwnPartner().catch(() => null);
  if (!own || !z.uuid().safeParse(id).success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  // Ẩn: luôn được. Hiện lại: chuyển về chờ duyệt.
  const [row] = await db
    .update(schema.partnerOffers)
    .set(hidden ? { status: "hidden" } : { status: "pending", rejectReason: null })
    .where(and(eq(schema.partnerOffers.id, id), eq(schema.partnerOffers.partnerId, own.partner.id)))
    .returning({ id: schema.partnerOffers.id });
  if (!row) return { ok: false, error: "Không tìm thấy ưu đãi" };
  revalidatePath("/thanh-vien/doi-tac");
  revalidatePath("/members/partners");
  revalidatePath("/doi-tac", "layout");
  return { ok: true, message: hidden ? "Đã ẩn ưu đãi" : "Đã gửi duyệt lại" };
}
