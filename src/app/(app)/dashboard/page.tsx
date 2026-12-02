import Link from "next/link";
import { and, count, eq, gte } from "drizzle-orm";
import {
  ArrowRight,
  Cable,
  CheckCircle2,
  Circle,
  MessageSquareText,
  MessagesSquare,
  UserRoundPlus,
} from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Tổng quan" };

async function getStats() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [[conv], [msg], [lead], [chan], [openrouter], [docs], [qa], [tests]] =
    await Promise.all([
      db
        .select({ n: count() })
        .from(schema.conversations)
        .where(and(eq(schema.conversations.isTest, false), gte(schema.conversations.createdAt, since))),
      db
        .select({ n: count() })
        .from(schema.messages)
        .innerJoin(schema.conversations, eq(schema.messages.conversationId, schema.conversations.id))
        .where(and(eq(schema.conversations.isTest, false), gte(schema.messages.createdAt, since))),
      db.select({ n: count() }).from(schema.leads).where(gte(schema.leads.createdAt, since)),
      db
        .select({ n: count() })
        .from(schema.channels)
        .where(eq(schema.channels.status, "connected")),
      db.select({ n: count() }).from(schema.settings).where(eq(schema.settings.key, "openrouter")),
      db.select({ n: count() }).from(schema.knowledgeDocuments),
      db.select({ n: count() }).from(schema.qaPairs),
      db.select({ n: count() }).from(schema.conversations).where(eq(schema.conversations.isTest, true)),
    ]);
  return {
    conversations: conv.n,
    messages: msg.n,
    leads: lead.n,
    channels: chan.n,
    setup: [
      { done: openrouter.n > 0, label: "Nhập OpenRouter API key và chọn model", href: "/settings/ai" },
      { done: docs.n + qa.n > 0, label: "Thêm tài liệu hoặc cặp hỏi – đáp cho bot", href: "/train/knowledge" },
      { done: tests.n > 0, label: "Chat thử và sửa các câu trả lời chưa đúng", href: "/train/playground" },
      { done: chan.n > 0, label: "Kết nối Zalo, Messenger, Telegram hoặc website", href: "/settings/channels" },
    ],
  };
}

const nf = new Intl.NumberFormat("vi-VN");

export default async function DashboardPage() {
  const user = await requireUser();
  const stats = await getStats();
  const doneCount = stats.setup.filter((s) => s.done).length;

  const cards = [
    { label: "Hội thoại", value: stats.conversations, icon: MessagesSquare, hint: "30 ngày qua" },
    { label: "Tin nhắn", value: stats.messages, icon: MessageSquareText, hint: "30 ngày qua" },
    { label: "Khách tiềm năng", value: stats.leads, icon: UserRoundPlus, hint: "30 ngày qua" },
    { label: "Kênh đang kết nối", value: stats.channels, icon: Cable, hint: "Zalo · Messenger · Telegram · Web" },
  ];

  return (
    <>
      <PageHeader
        title={`Xin chào, ${user.name}`}
        description="Tình hình chăm sóc khách hàng của Bot CSKH"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardDescription>{c.label}</CardDescription>
              <c.icon className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="font-heading text-3xl font-semibold tabular-nums">{nf.format(c.value)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {doneCount < stats.setup.length && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Thiết lập ban đầu</CardTitle>
            <CardDescription>
              Đã xong {doneCount}/{stats.setup.length} bước để bot sẵn sàng trả lời khách
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1">
            {stats.setup.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className="group flex items-center gap-3 rounded-md px-2 py-2.5 text-sm hover:bg-muted"
              >
                {s.done ? (
                  <CheckCircle2 className="size-5 text-emerald-600" />
                ) : (
                  <Circle className="size-5 text-muted-foreground/60" />
                )}
                <span className={s.done ? "text-muted-foreground line-through" : ""}>{s.label}</span>
                <ArrowRight className="ml-auto size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        Biểu đồ theo ngày, theo kênh và theo nhóm khách sẽ có ở Giai đoạn 4.
      </p>
    </>
  );
}
