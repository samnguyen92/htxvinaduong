import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { AlertTriangle, Download, Link2 } from "lucide-react";
import { cn } from "cn";
import { appUrl } from "@/lib/channels/store";
import { LEAD_STATUS_LABELS } from "@/lib/labels";
import { getReferralSettings, requireActiveMember } from "@/lib/members";
import { offersForMember } from "@/lib/partners";
import { partnerPath } from "@/lib/partners-shared";
import { COMMISSION_STATUS_COLORS, COMMISSION_STATUS_LABELS, formatVnd } from "@/lib/members-shared";
import { memberAttention } from "@/lib/member-services";
import { invitedCount, memberCommissions, memberReferrals, referralItems } from "@/lib/member-portal";
import { formatPrice } from "@/lib/site/catalog-shared";
import { Container } from "../../_components/parts";
import { CopyLink } from "./_parts/copy-link";
import { MemberHeader } from "./_parts/member-nav";

export const metadata: Metadata = { title: "Khu vực thành viên", robots: { index: false } };

// Trạng thái phiếu khách theo cách thành viên hiểu.
const REF_STATUS: Record<string, string> = { ...LEAD_STATUS_LABELS, new: "Mới đăng ký", contacted: "Đang tư vấn" };

function date(iso: string) {
  return new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-xl font-bold tracking-tight", tone)}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Section({ id, title, text, children }: { id?: string; title: string; text?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function MemberHome() {
  const me = await requireActiveMember();
  const base = appUrl();
  const link = (path: string) => `${base}${path}${path.includes("?") ? "&" : "?"}ref=${me.refCode}`;
  const homeLink = link("/");
  const [items, referrals, commissions, invited, qr, todo, offers] = await Promise.all([
    referralItems(),
    memberReferrals(me.id),
    memberCommissions(me.id),
    invitedCount(me.id),
    QRCode.toDataURL(homeLink, { margin: 1, width: 360 }),
    memberAttention(me.id),
    getReferralSettings().then((s) => offersForMember(me.id, s.defaultRate)),
  ]);
  const todoLines = [
    todo.tripsToAccept > 0 && { href: "/thanh-vien/dich-vu#chuyen-di", text: `${todo.tripsToAccept} chuyến đi đang chờ bạn nhận` },
    todo.overdue > 0 && { href: "/thanh-vien/dich-vu#hop-dong", text: `${todo.overdue} kỳ thanh toán quá hạn` },
    todo.dueSoon > 0 && { href: "/thanh-vien/dich-vu#hop-dong", text: `${todo.dueSoon} kỳ thanh toán đến hạn trong 7 ngày` },
  ].filter((x): x is { href: string; text: string } => Boolean(x));
  const won = referrals.filter((r) => r.status === "won").length;
  const t = commissions.totals;
  const missingBank = !me.bankAccount || !me.bankName || !me.idNumber;

  return (
    <>
      <MemberHeader me={me} active="home" />
      <Container className="grid gap-6 py-8 sm:py-10">
        {todoLines.length > 0 && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="size-4" /> Việc cần làm
            </p>
            <ul className="mt-1 list-inside list-disc">
              {todoLines.map((x) => (
                <li key={x.text}>
                  <Link href={x.href} className="underline underline-offset-2">
                    {x.text}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {missingBank && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>
              Bạn chưa khai báo đủ CCCD và tài khoản ngân hàng để nhận hoa hồng.{" "}
              <Link href="/thanh-vien/tai-khoan" className="font-semibold underline underline-offset-2">
                Cập nhật ngay
              </Link>
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Khách đã giới thiệu" value={String(referrals.length)} hint={`${won} chốt thành công`} />
          <Stat label="Thành viên đã mời" value={String(invited)} />
          <Stat label="Hoa hồng chờ duyệt" value={formatVnd(t.pending)} tone="text-amber-700" />
          <Stat label="Đã duyệt, chờ chi trả" value={formatVnd(t.approved)} tone="text-sky-700" />
          <Stat label="Đã nhận" value={formatVnd(t.paid)} tone="text-emerald-700" />
        </div>

        <Section
          title="Link giới thiệu của bạn"
          text="Gửi link hoặc mã QR cho khách qua Zalo, Facebook. Khách bấm link rồi đăng ký tư vấn trong 30 ngày sẽ được tính cho bạn."
        >
          <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/60 p-3">
                <Link2 className="size-4 text-muted-foreground" />
                <code className="min-w-0 flex-1 truncate text-sm">{homeLink}</code>
                <CopyLink url={homeLink} />
              </div>
              <p className="text-sm text-muted-foreground">
                Mã giới thiệu: <b className="text-foreground">{me.refCode}</b>. Người khác đăng ký thành viên bằng mã này sẽ
                được ghi là do bạn mời. Muốn giới thiệu đúng một dịch vụ hay sản phẩm, lấy link ở mục bên dưới.
              </p>
            </div>
            <div className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- ảnh QR dạng data URL */}
              <img src={qr} alt={`Mã QR link giới thiệu ${me.refCode}`} width={160} height={160} className="rounded-lg border" />
              <a href={qr} download={`vinaduong-gioi-thieu-${me.refCode}.png`} className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                <Download className="size-3.5" /> Tải mã QR
              </a>
            </div>
          </div>
        </Section>

        <Section
          id="san-pham"
          title="Dịch vụ và sản phẩm"
          text={`Hoa hồng tính theo % giá trị đơn khi chốt thành công (thuê xe dài hạn: % tiền tháng đầu). Mức chung: ${items.defaultRate}%.`}
        >
          <div className="grid gap-6">
            {items.services.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Dịch vụ</p>
                <ul className="divide-y rounded-xl border">
                  {items.services.map((s) => (
                    <li key={s.path} className="flex flex-wrap items-center gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <Link href={s.path} target="_blank" className="font-medium hover:text-primary">
                          {s.title}
                        </Link>
                        <p className="line-clamp-1 text-xs text-muted-foreground">{s.summary}</p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{s.rate}%</span>
                      <CopyLink url={link(s.path)} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {items.products.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Sản phẩm</p>
                <ul className="divide-y rounded-xl border">
                  {items.products.map((p) => (
                    <li key={p.path} className="flex flex-wrap items-center gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <Link href={p.path} target="_blank" className="font-medium hover:text-primary">
                          {p.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {[p.category, p.price != null ? formatPrice(p.price) : "Giá liên hệ"].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{p.rate}%</span>
                      <CopyLink url={link(p.path)} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Section>

        {offers.length > 0 && (
          <Section
            id="uu-dai"
            title="Ưu đãi đối tác"
            text="Gửi link cho khách: khách bấm link sẽ thấy mã ưu đãi, và lượt bấm được ghi cho bạn. Khi đối tác báo đơn, HTX ghi nhận và tính hoa hồng."
          >
            <ul className="divide-y rounded-xl border">
              {offers.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`${partnerPath(o.partnerSlug)}#uu-dai-${o.id}`} target="_blank" className="font-medium hover:text-primary">
                      {o.partnerName}: {o.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {[o.discountText, o.couponCode && `Mã ${o.couponCode}`, `Khách của bạn bấm: ${o.clicks.total} (30 ngày: ${o.clicks.last30})`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{o.rate}%</span>
                  <CopyLink url={`${link(partnerPath(o.partnerSlug))}#uu-dai-${o.id}`} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section id="khach" title="Khách đã giới thiệu" text="Tên và số điện thoại khách được rút gọn để bảo vệ thông tin cá nhân.">
          {referrals.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có khách nào. Hãy gửi link giới thiệu ở trên.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">Ngày</th>
                    <th className="py-2 pr-3 font-medium">Khách</th>
                    <th className="py-2 pr-3 font-medium">Quan tâm</th>
                    <th className="py-2 pr-3 font-medium">Trạng thái</th>
                    <th className="py-2 text-right font-medium">Hoa hồng</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {referrals.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{date(r.createdAt)}</td>
                      <td className="py-2.5 pr-3">{r.customer}</td>
                      <td className="py-2.5 pr-3">{r.item}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{REF_STATUS[r.status]}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {r.commission && r.commission.status !== "cancelled" ? (
                          <>
                            {formatVnd(r.commission.amount)}
                            <span className={cn("ml-1.5 rounded px-1.5 py-0.5 text-[11px]", COMMISSION_STATUS_COLORS[r.commission.status])}>
                              {COMMISSION_STATUS_LABELS[r.commission.status]}
                            </span>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section id="hoa-hong" title="Lịch sử hoa hồng">
          {commissions.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có hoa hồng. Hoa hồng được ghi nhận khi khách bạn giới thiệu chốt đơn thành công.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">Ngày</th>
                    <th className="py-2 pr-3 font-medium">Nội dung</th>
                    <th className="py-2 pr-3 text-right font-medium">Giá trị đơn</th>
                    <th className="py-2 pr-3 text-right font-medium">%</th>
                    <th className="py-2 pr-3 text-right font-medium">Hoa hồng</th>
                    <th className="py-2 font-medium">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {commissions.rows.map((c) => (
                    <tr key={c.id} className={c.status === "cancelled" ? "text-muted-foreground line-through" : undefined}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{date(c.createdAt)}</td>
                      <td className="py-2.5 pr-3">{c.title}</td>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap">{formatVnd(c.baseAmount)}</td>
                      <td className="py-2.5 pr-3 text-right">{c.rate}%</td>
                      <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">{formatVnd(c.amount)}</td>
                      <td className="py-2.5 whitespace-nowrap">
                        <span className={cn("rounded px-1.5 py-0.5 text-xs no-underline", COMMISSION_STATUS_COLORS[c.status])}>
                          {COMMISSION_STATUS_LABELS[c.status]}
                        </span>
                        {c.paidAt && <span className="ml-1.5 text-xs text-muted-foreground">{date(c.paidAt)}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </Container>
    </>
  );
}
