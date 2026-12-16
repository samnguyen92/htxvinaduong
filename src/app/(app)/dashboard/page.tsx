import Link from "next/link";
import { count, eq } from "drizzle-orm";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Clock,
  Coins,
  Hand,
  MessageSquareText,
  MessagesSquare,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import { INTENT_LABELS, LEAD_STATUS_LABELS, type Intent, type LeadStatus } from "@/lib/labels";
import { getDashboardStats, RANGES, type RangeDays } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DailyBars, HBars, type Series } from "./charts";
import { TeachList } from "./teach-list";

export const metadata = { title: "Tổng quan" };

/** Màu chuỗi theo kênh: thứ tự cố định, đã kiểm tra phân biệt được với người mù màu. */
const CHANNEL_SERIES: Series[] = [
  { key: "zalo", label: CHANNEL_LABELS.zalo, color: "#257de0" },
  { key: "facebook", label: CHANNEL_LABELS.facebook, color: "#f47230" },
  { key: "telegram", label: CHANNEL_LABELS.telegram, color: "#00b894" },
  { key: "web", label: CHANNEL_LABELS.web, color: "#f2a600" },
  { key: "zalo_bot", label: CHANNEL_LABELS.zalo_bot, color: "#6b3fb8" },
];
const MAGNITUDE = "#257de0";

const KIND_LABELS = {
  reply: "Trả lời khách",
  analyze: "Phân loại khách & trích thông tin",
  vision: "Đọc ảnh chụp đoạn chat",
} as const;

const nf = new Intl.NumberFormat("vi-VN");
const usd = (v: number) => `$${v < 1 ? v.toFixed(4) : v.toFixed(2)}`;
const RATE = Number(process.env.USD_VND_RATE) || 26_000;
const vnd = (v: number) => {
  const d = v * RATE;
  return `${nf.format(d >= 10_000 ? Math.round(d / 100) * 100 : Math.round(d))} đ`;
};

async function getSetup() {
  const [[openrouter], [docs], [qa], [tests], [chan]] = await Promise.all([
    db.select({ n: count() }).from(schema.settings).where(eq(schema.settings.key, "openrouter")),
    db.select({ n: count() }).from(schema.knowledgeDocuments),
    db.select({ n: count() }).from(schema.qaPairs),
    db.select({ n: count() }).from(schema.conversations).where(eq(schema.conversations.isTest, true)),
    db.select({ n: count() }).from(schema.channels).where(eq(schema.channels.status, "connected")),
  ]);
  return [
    { done: openrouter!.n > 0, label: "Nhập OpenRouter API key và chọn model", href: "/settings/ai" },
    { done: docs!.n + qa!.n > 0, label: "Thêm tài liệu hoặc cặp hỏi – đáp cho bot", href: "/train/knowledge" },
    { done: tests!.n > 0, label: "Chat thử và sửa các câu trả lời chưa đúng", href: "/train/playground" },
    { done: chan!.n > 0, label: "Kết nối Zalo, Messenger, Telegram hoặc website", href: "/settings/channels" },
  ];
}

function Delta({ now, prev, invert }: { now: number; prev: number; invert?: boolean }) {
  if (!prev && !now) return null;
  if (!prev) return <span className="text-xs text-muted-foreground">kỳ trước: 0</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  if (pct === 0) return <span className="text-xs text-muted-foreground">bằng kỳ trước</span>;
  const up = pct > 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", good ? "text-emerald-700" : "text-red-700")}>
      <Icon className="size-3.5" />
      {up ? "+" : ""}
      {pct}% <span className="font-normal text-muted-foreground">so với kỳ trước</span>
    </span>
  );
}

function Kpi({
  label,
  value,
  icon: Icon,
  foot,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  foot?: React.ReactNode;
}) {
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

export default async function DashboardPage(props: PageProps<"/dashboard">) {
  const user = await requireUser();
  const { range } = await props.searchParams;
  const days = (RANGES.find((r) => String(r) === range) ?? 30) as RangeDays;
  const bot = await getDefaultBot();
  const [s, setup] = await Promise.all([getDashboardStats(bot.id, days), getSetup()]);
  const k = s.kpi;
  const doneCount = setup.filter((x) => x.done).length;

  const handoffRate = k.conversations ? Math.round((k.handoffs / k.conversations) * 100) : 0;
  const costPerConv = k.conversations ? k.cost / k.conversations : 0;
  const leadTotal = Object.values(s.leadStatus).reduce((a, b) => a + (b ?? 0), 0);

  const channelRows = CHANNEL_SERIES.map((c) => ({
    ...c,
    row: s.byChannel.find((r) => r.type === c.key),
  })).filter((c) => c.row);

  const intents: Intent[] = ["driver_rent", "owner_join", "company_rent", "other", "unknown"];

  return (
    <>
      <PageHeader
        title={`Xin chào, ${user.name}`}
        description={`Tình hình chăm sóc khách hàng của ${bot.name} trong ${days} ngày qua`}
        actions={
          <div className="inline-flex rounded-lg border bg-background p-0.5" role="group" aria-label="Khoảng thời gian">
            {RANGES.map((r) => (
              <Link
                key={r}
                href={r === 30 ? "/dashboard" : `/dashboard?range=${r}`}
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

      {doneCount < setup.length && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Thiết lập ban đầu</CardTitle>
            <CardDescription>
              Đã xong {doneCount}/{setup.length} bước để bot sẵn sàng trả lời khách
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1">
            {setup.map((x) => (
              <Link key={x.href} href={x.href} className="group flex items-center gap-3 rounded-md px-2 py-2.5 text-sm hover:bg-muted">
                {x.done ? <CheckCircle2 className="size-5 text-emerald-600" /> : <Circle className="size-5 text-muted-foreground/60" />}
                <span className={x.done ? "text-muted-foreground line-through" : ""}>{x.label}</span>
                <ArrowRight className="ml-auto size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Hội thoại mới" value={nf.format(k.conversations)} icon={MessagesSquare} foot={<Delta now={k.conversations} prev={k.conversationsPrev} />} />
        <Kpi
          label="Tin nhắn của khách"
          value={nf.format(k.customerMessages)}
          icon={MessageSquareText}
          foot={<Delta now={k.customerMessages} prev={k.customerMessagesPrev} />}
        />
        <Kpi label="Khách tiềm năng" value={nf.format(k.leads)} icon={UserRoundPlus} foot={<Delta now={k.leads} prev={k.leadsPrev} />} />
        <Kpi
          label="Chuyển nhân viên"
          value={`${handoffRate}%`}
          icon={Hand}
          foot={<span className="text-xs text-muted-foreground">{nf.format(k.handoffs)} lần · {nf.format(k.staffReplies)} tin NV trả lời</span>}
        />
        <Kpi
          label="Bot trả lời trung bình"
          value={k.avgLatencyMs == null ? "–" : `${(k.avgLatencyMs / 1000).toFixed(1)} giây`}
          icon={Clock}
          foot={<span className="text-xs text-muted-foreground">{nf.format(k.botReplies)} câu trả lời</span>}
        />
        <Kpi
          label="Chi phí AI"
          value={usd(k.cost)}
          icon={Coins}
          foot={<span className="text-xs text-muted-foreground">≈ {vnd(k.cost)}</span>}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Hội thoại mới theo ngày</CardTitle>
            <CardDescription>Theo kênh khách nhắn tới</CardDescription>
          </CardHeader>
          <CardContent>
            <DailyBars data={s.daily} series={CHANNEL_SERIES} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Nhóm khách</CardTitle>
            <CardDescription>Số hội thoại theo nhu cầu bot nhận diện được</CardDescription>
          </CardHeader>
          <CardContent>
            <HBars
              color={MAGNITUDE}
              items={intents.map((i) => {
                const r = s.byIntent.find((x) => x.intent === i);
                return {
                  label: INTENT_LABELS[i],
                  value: r?.conversations ?? 0,
                  hint: r?.leads ? `${r.leads} khách tiềm năng${r.won ? ` · ${r.won} thành công` : ""}` : undefined,
                };
              })}
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Theo kênh</CardTitle>
            <CardDescription>Hội thoại mới, tin nhắn khách, khách tiềm năng và số lần chuyển nhân viên</CardDescription>
          </CardHeader>
          <CardContent>
            {channelRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Chưa kết nối kênh nào.{" "}
                <Link href="/settings/channels" className="text-primary hover:underline">
                  Kết nối kênh
                </Link>
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b">
                      <th className="py-2 font-medium">Kênh</th>
                      <th className="py-2 text-right font-medium">Hội thoại</th>
                      <th className="py-2 text-right font-medium">Tin nhắn khách</th>
                      <th className="py-2 text-right font-medium">Khách tiềm năng</th>
                      <th className="py-2 text-right font-medium">Chuyển NV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y tabular-nums">
                    {channelRows.map(({ key, label, color, row }) => (
                      <tr key={key}>
                        <td className="py-2.5">
                          <span className="flex items-center gap-2">
                            <span className="size-2.5 rounded-sm" style={{ background: color }} />
                            {label}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">{nf.format(row!.conversations)}</td>
                        <td className="py-2.5 text-right">{nf.format(row!.messages)}</td>
                        <td className="py-2.5 text-right">{nf.format(row!.leads)}</td>
                        <td className="py-2.5 text-right">{nf.format(row!.handoffs)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Khách tiềm năng</CardTitle>
            <CardDescription>{nf.format(leadTotal)} phiếu tạo trong kỳ, theo trạng thái hiện tại</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((st) => (
              <Link key={st} href={`/leads?status=${st}`} className="rounded-lg border p-3 transition-colors hover:border-primary/40">
                <p className="text-xs text-muted-foreground">{LEAD_STATUS_LABELS[st]}</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums">{nf.format(s.leadStatus[st] ?? 0)}</p>
              </Link>
            ))}
            <p className="col-span-2 mt-1 text-xs text-muted-foreground">
              Tỉ lệ thành công:{" "}
              <span className="font-medium text-foreground">
                {leadTotal ? Math.round(((s.leadStatus.won ?? 0) / leadTotal) * 100) : 0}%
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Chi phí AI theo ngày</CardTitle>
            <CardDescription>
              Chi phí OpenRouter cho khách thật (không gồm chat thử). Trung bình {usd(costPerConv)} mỗi hội thoại.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <DailyBars
              data={s.dailyCost}
              series={[{ key: "cost", label: "Chi phí", color: MAGNITUDE }]}
              unit="usd"
              height={140}
              emptyText="Chưa phát sinh chi phí"
            />
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2 font-medium">Hạng mục</th>
                  <th className="py-2 text-right font-medium">Lượt gọi</th>
                  <th className="py-2 text-right font-medium">Token</th>
                  <th className="py-2 text-right font-medium">Chi phí</th>
                </tr>
              </thead>
              <tbody className="divide-y tabular-nums">
                {s.costByKind.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-3 text-muted-foreground">
                      Chưa có lượt gọi AI nào
                    </td>
                  </tr>
                )}
                {[...s.costByKind]
                  .sort((a, b) => b.cost - a.cost)
                  .map((r) => (
                    <tr key={`${r.kind}-${r.is_test}`}>
                      <td className="py-2">
                        {r.kind === "reply" && r.is_test ? "Chat thử (dạy bot)" : KIND_LABELS[r.kind]}
                      </td>
                      <td className="py-2 text-right">{nf.format(r.calls)}</td>
                      <td className="py-2 text-right">{nf.format(r.tokens)}</td>
                      <td className="py-2 text-right">{usd(r.cost)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Câu hỏi bot chưa có dữ liệu</CardTitle>
            <CardDescription>Khách hỏi nhưng bot không có thông tin trong tài liệu hay câu mẫu. Dạy bot để lần sau trả lời được.</CardDescription>
          </CardHeader>
          <CardContent>
            <TeachList items={s.unanswered} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
