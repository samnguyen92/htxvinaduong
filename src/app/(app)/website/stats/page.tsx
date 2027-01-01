import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Eye,
  Hourglass,
  Layers,
  MessagesSquare,
  Radio,
  MousePointerClick,
  Search,
  Settings,
  UserRoundPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { CHANNEL_LABELS, type ChannelType } from "@/lib/channels/types";
import { formatDate, periodFor, type Period } from "@/lib/periods";
import { CLICK_EVENTS, getWebsiteReport, type Section } from "@/lib/website-stats";
import { getVisitorReport, ONLINE_WINDOW_MIN } from "@/lib/site-analytics";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DailyBars } from "../../dashboard/charts";
import { placeName, SessionList, shortDuration } from "./session-list";

export const metadata = { title: "Thống kê website" };

// Gọi API của Google có thể mất vài giây.
export const maxDuration = 60;

const RANGES = [7, 30, 90] as const;
const nf = new Intl.NumberFormat("vi-VN");
const pct = (v: number) => `${(v * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;

function duration(sec: number) {
  const s = Math.round(sec);
  return s < 60 ? `${s} giây` : `${Math.floor(s / 60)} phút ${s % 60} giây`;
}

function Delta({ now, prev, invert }: { now: number; prev: number; invert?: boolean }) {
  if (!prev && !now) return null;
  if (!prev) return <span className="text-xs text-muted-foreground">kỳ trước: 0</span>;
  const p = Math.round(((now - prev) / prev) * 100);
  if (p === 0) return <span className="text-xs text-muted-foreground">bằng kỳ trước</span>;
  const up = p > 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", good ? "text-emerald-700" : "text-red-700")}>
      <Icon className="size-3.5" />
      {up ? "+" : ""}
      {p}% <span className="font-normal text-muted-foreground">so với kỳ trước</span>
    </span>
  );
}

function Kpi({ label, value, icon: Icon, foot }: { label: string; value: string; icon: LucideIcon; foot?: React.ReactNode }) {
  return (
    <Card size="sm">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardDescription>{label}</CardDescription>
        <Icon className="size-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <p className="font-heading text-2xl font-semibold tabular-nums">{value}</p>
        <div className="mt-1 min-h-4">{foot}</div>
      </CardContent>
    </Card>
  );
}

/** Danh sách xếp hạng có thanh ngang (một màu), số ở cuối dòng. */
function RankList({ items, empty = "Chưa có dữ liệu" }: { items: { label: React.ReactNode; value: number; hint?: string; key: string }[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="grid gap-3">
      {items.map((it) => (
        <li key={it.key} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{it.label}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {nf.format(it.value)}
              {it.hint && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{it.hint}</span>}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-muted">
            <div className="h-full rounded-full bg-[#257de0]" style={{ width: `${(it.value / max) * 100}%`, minWidth: it.value ? 2 : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function NotReady({ section, title, isAdmin }: { section: Section<unknown>; title: string; isAdmin: boolean }) {
  if (section.status === "ok") return null;
  const off = section.status === "off";
  return (
    <Card className="mb-6">
      <CardContent className="flex items-start gap-3 text-sm">
        {off ? <Settings className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />}
        <div>
          <p className="font-medium">
            {title}: {off ? "chưa kết nối" : "không đọc được số liệu"}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            {off ? section.reason : section.error}.{" "}
            {isAdmin ? (
              <Link href="/settings/google" className="font-medium text-foreground underline underline-offset-2">
                Mở Cài đặt → Google Analytics
              </Link>
            ) : (
              "Nhờ quản trị viên kiểm tra trong Cài đặt → Google Analytics."
            )}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function WebsiteStatsPage(props: PageProps<"/website/stats">) {
  const user = await requireUser();
  const { range } = await props.searchParams;
  const days = RANGES.find((r) => String(r) === range) ?? 30;
  const period: Period = periodFor(days);
  const [report, vr] = await Promise.all([getWebsiteReport(period), getVisitorReport(period)]);
  const v = vr.totals;
  const isAdmin = user.role === "admin";
  const ga = report.ga.status === "ok" ? report.ga.data : null;
  const sc = report.sc.status === "ok" ? report.sc.data : null;
  const chat = report.chat.status === "ok" ? report.chat.data : null;

  return (
    <>
      <PageHeader
        title="Thống kê website"
        description={`Từ ${formatDate(period.start)} đến ${formatDate(period.end)} · bộ đếm của website, Google Analytics, Search Console và tin nhắn của khách`}
        actions={
          <div className="inline-flex rounded-lg border bg-background p-0.5" role="group" aria-label="Khoảng thời gian">
            {RANGES.map((r) => (
              <Link
                key={r}
                href={r === 30 ? "/website/stats" : `/website/stats?range=${r}`}
                aria-current={r === days ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm",
                  r === days ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {r} ngày
              </Link>
            ))}
          </div>
        }
      />

      <h2 className="mb-1 font-heading text-lg font-semibold">Người truy cập website</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Bộ đếm riêng của hệ thống, không cần Google. Không tính bot và nhân viên đang đăng nhập.
      </p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Người truy cập" value={nf.format(v.visitors)} icon={Users} foot={<Delta now={v.visitors} prev={vr.prev.visitors} />} />
        <Kpi label="Khách mới" value={nf.format(v.newVisitors)} icon={UserRoundPlus} foot={<Delta now={v.newVisitors} prev={vr.prev.newVisitors} />} />
        <Kpi label="Lượt xem trang" value={nf.format(v.views)} icon={Eye} foot={<Delta now={v.views} prev={vr.prev.views} />} />
        <Kpi
          label="Thời gian trung bình / lượt vào"
          value={shortDuration(v.avgSessionSec)}
          icon={Hourglass}
          foot={<span className="text-xs text-muted-foreground">{nf.format(v.sessions)} lượt vào</span>}
        />
        <Kpi
          label="Số trang / lượt vào"
          value={v.pagesPerSession.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}
          icon={Layers}
          foot={<span className="text-xs text-muted-foreground">{pct(v.bounceRate)} chỉ xem 1 trang</span>}
        />
        <Kpi
          label="Đang xem website"
          value={nf.format(vr.online)}
          icon={Radio}
          foot={<span className="text-xs text-muted-foreground">trong {ONLINE_WINDOW_MIN} phút qua</span>}
        />
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Người truy cập mỗi ngày</CardTitle>
        </CardHeader>
        <CardContent>
          <DailyBars data={vr.daily} series={[{ key: "visitors", label: "Người truy cập", color: "#257de0" }]} />
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Trang xem nhiều</CardTitle>
            <CardDescription>Lượt xem · số người · thời gian xem trung bình</CardDescription>
          </CardHeader>
          <CardContent>
            <RankList
              items={vr.pages.map((p) => ({
                key: p.path,
                label: (
                  <a href={p.path} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {p.path}
                  </a>
                ),
                value: p.views,
                hint: `${nf.format(p.visitors)} người · ${shortDuration(p.avg_sec)}`,
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Khách đến từ đâu</CardTitle>
            <CardDescription>Số lượt vào theo nguồn (Trực tiếp: gõ địa chỉ, bấm link trong tin nhắn hoặc ứng dụng)</CardDescription>
          </CardHeader>
          <CardContent>
            <RankList items={vr.sources.map((s) => ({ key: s.label, label: s.label, value: s.sessions }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Thiết bị và trình duyệt</CardTitle>
            <CardDescription>Số người truy cập</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <RankList items={vr.devices.map((d) => ({ key: d.label, label: d.label, value: d.visitors }))} />
            <RankList items={vr.browsers.map((d) => ({ key: d.label, label: d.label, value: d.visitors }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Khu vực</CardTitle>
            <CardDescription>Ước lượng theo mạng của khách · số người truy cập</CardDescription>
          </CardHeader>
          <CardContent>
            <RankList
              items={vr.cities.map((c) => ({ key: `${c.city}|${c.country}`, label: placeName(c.city, c.country), value: c.visitors }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Khách vừa vào website</CardTitle>
          <CardDescription>30 lượt vào gần nhất · chấm xanh: đang xem · bấm nhãn khách để xem các lần trước của khách đó</CardDescription>
        </CardHeader>
        <CardContent>
          <SessionList sessions={vr.recent} />
        </CardContent>
      </Card>

      <h2 className="mt-10 mb-3 font-heading text-lg font-semibold">Lượt truy cập (Google Analytics)</h2>
      <NotReady section={report.ga} title="Google Analytics" isAdmin={isAdmin} />
      {ga && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
            <Kpi label="Người truy cập" value={nf.format(ga.totals.users)} icon={Users} foot={<Delta now={ga.totals.users} prev={ga.prev.users} />} />
            <Kpi
              label="Người mới"
              value={nf.format(ga.totals.newUsers)}
              icon={UserRoundPlus}
              foot={<Delta now={ga.totals.newUsers} prev={ga.prev.newUsers} />}
            />
            <Kpi label="Lượt xem trang" value={nf.format(ga.totals.views)} icon={Eye} foot={<Delta now={ga.totals.views} prev={ga.prev.views} />} />
            <Kpi
              label="Thời gian trung bình / phiên"
              value={duration(ga.totals.avgSessionSec)}
              icon={Hourglass}
              foot={<span className="text-xs text-muted-foreground">{nf.format(ga.totals.sessions)} phiên · tương tác {pct(ga.totals.engagementRate)}</span>}
            />
            <Kpi
              label="Đang xem website"
              value={ga.online == null ? "–" : nf.format(ga.online)}
              icon={MousePointerClick}
              foot={<span className="text-xs text-muted-foreground">trong 30 phút qua</span>}
            />
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Người truy cập mỗi ngày</CardTitle>
            </CardHeader>
            <CardContent>
              <DailyBars data={ga.daily} series={[{ key: "users", label: "Người truy cập", color: "#257de0" }]} />
            </CardContent>
          </Card>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Trang xem nhiều</CardTitle>
                <CardDescription>Lượt xem · số người</CardDescription>
              </CardHeader>
              <CardContent>
                <RankList
                  items={ga.pages.map((p) => ({
                    key: p.path,
                    label: (
                      <a href={p.path} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        {p.path}
                      </a>
                    ),
                    value: p.views,
                    hint: `${nf.format(p.users)} người`,
                  }))}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Khách đến từ đâu</CardTitle>
                <CardDescription>Số phiên theo nguồn</CardDescription>
              </CardHeader>
              <CardContent>
                <RankList items={ga.sources.map((s) => ({ key: s.label, label: s.label, value: s.sessions }))} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Thiết bị và khu vực</CardTitle>
                <CardDescription>Số người truy cập</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 sm:grid-cols-2">
                <RankList items={ga.devices.map((d) => ({ key: d.label, label: d.label, value: d.users }))} />
                <RankList items={ga.cities.map((c) => ({ key: c.label, label: c.label, value: c.users }))} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Khách bấm liên hệ</CardTitle>
                <CardDescription>Đếm từ khi gắn mã theo dõi mới (có sự kiện bấm gọi / Zalo / mở chat)</CardDescription>
              </CardHeader>
              <CardContent>
                <RankList
                  items={(Object.keys(CLICK_EVENTS) as (keyof typeof CLICK_EVENTS)[]).map((k) => ({
                    key: k,
                    label: CLICK_EVENTS[k],
                    value: ga.clicks[k],
                  }))}
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <h2 className="mt-10 mb-3 font-heading text-lg font-semibold">Tìm kiếm trên Google (Search Console)</h2>
      <NotReady section={report.sc} title="Search Console" isAdmin={isAdmin} />
      {sc && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="Lượt nhấp" value={nf.format(sc.totals.clicks)} icon={MousePointerClick} foot={<Delta now={sc.totals.clicks} prev={sc.prev.clicks} />} />
            <Kpi
              label="Lượt hiển thị"
              value={nf.format(sc.totals.impressions)}
              icon={Eye}
              foot={<Delta now={sc.totals.impressions} prev={sc.prev.impressions} />}
            />
            <Kpi label="Tỷ lệ nhấp (CTR)" value={pct(sc.totals.ctr)} icon={Search} />
            <Kpi
              label="Vị trí trung bình"
              value={sc.totals.position ? sc.totals.position.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) : "–"}
              icon={Search}
              foot={<span className="text-xs text-muted-foreground">số càng nhỏ càng tốt</span>}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Số liệu Search Console thường trễ 2–3 ngày.</p>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Từ khoá khách tìm</CardTitle>
                <CardDescription>Lượt nhấp · lượt hiển thị</CardDescription>
              </CardHeader>
              <CardContent>
                <RankList
                  items={sc.queries.map((q) => ({ key: q.key, label: q.key, value: q.clicks, hint: `${nf.format(q.impressions)} hiển thị` }))}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Trang được tìm thấy nhiều</CardTitle>
                <CardDescription>Lượt nhấp · lượt hiển thị</CardDescription>
              </CardHeader>
              <CardContent>
                <RankList
                  items={sc.pages.map((q) => ({
                    key: q.key,
                    label: q.key.replace(/^https?:\/\/[^/]+/, "") || "/",
                    value: q.clicks,
                    hint: `${nf.format(q.impressions)} hiển thị`,
                  }))}
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <h2 className="mt-10 mb-3 font-heading text-lg font-semibold">Khách nhắn tin và đăng ký</h2>
      {chat ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            label="Hội thoại mới"
            value={nf.format(chat.newConversations)}
            icon={MessagesSquare}
            foot={
              <span className="text-xs text-muted-foreground">
                {(Object.entries(chat.byChannel) as [ChannelType, number][])
                  .map(([t, n]) => `${CHANNEL_LABELS[t]} ${nf.format(n)}`)
                  .join(" · ") || "chưa có"}
              </span>
            }
          />
          <Kpi label="Tin nhắn của khách" value={nf.format(chat.customerMessages)} icon={MessagesSquare} />
          <Kpi label="Đăng ký tư vấn trên website" value={nf.format(chat.webFormLeads)} icon={UserRoundPlus} />
          <Kpi
            label="Khách tiềm năng"
            value={nf.format(chat.leads)}
            icon={UserRoundPlus}
            foot={<span className="text-xs text-muted-foreground">{nf.format(chat.handoffs)} lần chuyển nhân viên</span>}
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Không đọc được số liệu tin nhắn.</p>
      )}
    </>
  );
}
