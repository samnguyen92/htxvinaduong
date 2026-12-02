import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { getOpenRouterConfig } from "@/lib/ai/config";
import { PageHeader } from "@/components/page-header";
import { NotConfiguredBanner } from "@/components/not-configured-banner";
import { QaHeaderActions } from "./qa-header-actions";
import { QaList } from "./qa-list";

// Server Action trên trang này có thể gọi AI / nền tảng nhắn tin (Vercel mặc định giới hạn thời gian chạy).
export const maxDuration = 60;

export const metadata = { title: "Cặp hỏi – đáp" };

export default async function QaPage() {
  const user = await requireUser();
  const bot = await getDefaultBot();
  const [rows, cfg] = await Promise.all([
    db
      .select({
        id: schema.qaPairs.id,
        question: schema.qaPairs.question,
        answer: schema.qaPairs.answer,
        source: schema.qaPairs.source,
        active: schema.qaPairs.active,
        indexed: sql<boolean>`${schema.qaPairs.embedding} is not null`,
        updatedAt: schema.qaPairs.updatedAt,
        author: schema.users.name,
      })
      .from(schema.qaPairs)
      .leftJoin(schema.users, eq(schema.qaPairs.createdById, schema.users.id))
      .where(eq(schema.qaPairs.botId, bot.id))
      .orderBy(desc(schema.qaPairs.updatedAt)),
    getOpenRouterConfig(),
  ]);

  return (
    <>
      <PageHeader
        title="Cặp hỏi – đáp"
        description="Câu trả lời mẫu được bot ưu tiên dùng khi khách hỏi câu có cùng ý"
        actions={<QaHeaderActions />}
      />
      {!cfg && <NotConfiguredBanner isAdmin={user.role === "admin"} />}
      <QaList items={rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }))} />
    </>
  );
}
