import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { getOpenRouterConfig } from "@/lib/ai/config";
import { PageHeader } from "@/components/page-header";
import { NotConfiguredBanner } from "@/components/not-configured-banner";
import { AddKnowledge } from "./add-knowledge";
import { DocumentsList } from "./documents-list";

// Server Action trên trang này có thể gọi AI / nền tảng nhắn tin (Vercel mặc định giới hạn thời gian chạy).
export const maxDuration = 60;

export const metadata = { title: "Tài liệu" };

export default async function KnowledgePage() {
  const user = await requireUser();
  const bot = await getDefaultBot();
  const [docs, cfg] = await Promise.all([
    db.query.knowledgeDocuments.findMany({
      where: eq(schema.knowledgeDocuments.botId, bot.id),
      orderBy: desc(schema.knowledgeDocuments.createdAt),
      columns: {
        id: true,
        title: true,
        source: true,
        sourceUrl: true,
        status: true,
        error: true,
        chunkCount: true,
        charCount: true,
        createdAt: true,
      },
    }),
    getOpenRouterConfig(),
  ]);

  return (
    <>
      <PageHeader
        title="Tài liệu"
        description="Bảng giá, điều kiện gia nhập, thủ tục, quy định… để bot tra cứu khi trả lời khách"
      />
      {!cfg && <NotConfiguredBanner isAdmin={user.role === "admin"} />}
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <AddKnowledge />
        <DocumentsList docs={docs.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() }))} />
      </div>
    </>
  );
}
