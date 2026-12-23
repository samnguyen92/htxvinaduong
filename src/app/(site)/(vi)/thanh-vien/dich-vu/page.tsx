import type { Metadata } from "next";
import { cn } from "cn";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import { notifyChannels, pendingMemberLinkCode } from "@/lib/member-notify";
import { requireActiveMember } from "@/lib/members";
import { formatVnd } from "@/lib/members-shared";
import { memberContracts, memberTrips } from "@/lib/member-services";
import {
  CONTRACT_CYCLE_LABELS,
  CONTRACT_STATUS_COLORS,
  CONTRACT_STATUS_LABELS,
  daysUntil,
  formatDate,
  todayVn,
} from "@/lib/member-services-shared";
import { Container } from "../../../_components/parts";
import { MemberHeader } from "../_parts/member-nav";
import { NotifyLink } from "../_parts/notify-link";
import { TripList } from "./trip-list";

export const metadata: Metadata = { title: "Dịch vụ của tôi", robots: { index: false } };

function Section({ id, title, text, children }: { id?: string; title: string; text?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function MyServicesPage() {
  const me = await requireActiveMember();
  const [contracts, trips, bots, code] = await Promise.all([
    memberContracts(me.id),
    memberTrips(me.id),
    notifyChannels(),
    pendingMemberLinkCode(me.id),
  ]);
  const linkedBot = me.notifyChatId ? bots.find((b) => b.id === me.notifyChannelId) : undefined;
  const month = todayVn().slice(0, 7);
  const doneThisMonth = trips.filter((t) => t.status === "completed" && t.completedAt && t.completedAt.slice(0, 7) === month);
  const isDriver = me.type === "driver" || me.type === "cooperative" || trips.length > 0;

  return (
    <>
      <MemberHeader me={me} active="services" />
      <Container className="space-y-6 py-8">
        {isDriver && (
          <Section
            id="chuyen-di"
            title="Chuyến đi được giao"
            text="Chuyến chở khách do HTX giới thiệu. Bấm Nhận chuyến để xem số điện thoại khách; chạy xong bấm Hoàn thành."
          >
            <div className="mb-4">
              <NotifyLink
                compact
                bots={bots}
                linked={linkedBot ? { channel: CHANNEL_LABELS[linkedBot.type], name: me.notifyName } : null}
                initialCode={code}
              />
            </div>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Chuyến xong tháng này</p>
                <p className="text-lg font-bold">{doneThisMonth.length}</p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Giá chuyến tháng này</p>
                <p className="text-lg font-bold">{formatVnd(doneThisMonth.reduce((s, t) => s + t.price, 0))}</p>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Thực nhận tháng này (sau phí HTX)</p>
                <p className="text-lg font-bold text-emerald-700">
                  {formatVnd(doneThisMonth.reduce((s, t) => s + t.price - t.fee, 0))}
                </p>
              </div>
            </div>
            <TripList trips={trips} />
          </Section>
        )}

        <Section id="hop-dong" title="Hợp đồng & dịch vụ đang dùng" text="Thuê xe, phù hiệu, bảo hiểm, đơn mua hàng… và lịch thanh toán.">
          {contracts.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Chưa có hợp đồng nào. Khi bạn đăng ký dịch vụ với HTX, nhân viên sẽ cập nhật tại đây.
            </p>
          ) : (
            <div className="space-y-4">
              {contracts.map((c) => {
                const left = c.endDate && c.status === "active" ? daysUntil(c.endDate) : null;
                return (
                  <article key={c.id} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-muted-foreground">{c.code}</p>
                        <h3 className="font-semibold">{c.title}</h3>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {[c.item, c.vehicle].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", CONTRACT_STATUS_COLORS[c.status])}>
                        {CONTRACT_STATUS_LABELS[c.status]}
                      </span>
                    </div>
                    <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="inline text-muted-foreground">Thời hạn: </dt>
                        <dd className="inline">
                          {formatDate(c.startDate)} → {c.endDate ? formatDate(c.endDate) : "không thời hạn"}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-muted-foreground">{CONTRACT_CYCLE_LABELS[c.cycle]}: </dt>
                        <dd className="inline font-medium">
                          {formatVnd(c.amount)}
                          {c.cycle === "monthly" ? "/tháng" : ""}
                        </dd>
                      </div>
                      {c.deposit > 0 && (
                        <div>
                          <dt className="inline text-muted-foreground">Tiền cọc: </dt>
                          <dd className="inline">{formatVnd(c.deposit)}</dd>
                        </div>
                      )}
                      <div>
                        <dt className="inline text-muted-foreground">Đã trả / còn lại: </dt>
                        <dd className="inline">
                          {formatVnd(c.paidSum)} / <b>{formatVnd(c.unpaidSum)}</b>
                        </dd>
                      </div>
                    </dl>
                    {left !== null && left <= 30 && (
                      <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-1.5 text-sm text-amber-800">
                        {left >= 0 ? `Hợp đồng hết hạn sau ${left} ngày. Liên hệ HTX nếu muốn gia hạn.` : "Hợp đồng đã quá ngày kết thúc."}
                      </p>
                    )}
                    {c.overdue > 0 && (
                      <p className="mt-2 rounded-lg bg-red-600/10 px-3 py-1.5 text-sm font-medium text-red-700">
                        Có {c.overdue} kỳ thanh toán quá hạn.
                      </p>
                    )}
                    {c.note && <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{c.note}</p>}
                    {c.payments.length > 0 && (
                      <details className="mt-3" open={c.overdue > 0 || undefined}>
                        <summary className="cursor-pointer text-sm font-medium text-primary">
                          Lịch thanh toán ({c.payments.filter((p) => p.paidAt).length}/{c.payments.length} kỳ đã trả)
                        </summary>
                        <ul className="mt-2 divide-y text-sm">
                          {c.payments.map((p) => (
                            <li key={p.id} className={cn("flex items-center justify-between gap-3 py-2", p.overdue && "text-red-700")}>
                              <div className="min-w-0">
                                <p>{p.label}</p>
                                <p className={cn("text-xs", p.overdue ? "text-red-600" : "text-muted-foreground")}>
                                  Hạn {formatDate(p.dueDate)}
                                </p>
                              </div>
                              <div className="text-right whitespace-nowrap">
                                <p className="font-medium">{formatVnd(p.amount)}</p>
                                <p className="text-xs">
                                  {p.paidAt ? (
                                    <span className="text-emerald-700">✓ Đã trả</span>
                                  ) : p.overdue ? (
                                    <span className="font-semibold">Quá hạn</span>
                                  ) : (
                                    <span className="text-muted-foreground">Chưa trả</span>
                                  )}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </Section>
      </Container>
    </>
  );
}
