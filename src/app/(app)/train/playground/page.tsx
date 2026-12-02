import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { getOpenRouterConfig } from "@/lib/ai/config";
import { PageHeader } from "@/components/page-header";
import { NotConfiguredBanner } from "@/components/not-configured-banner";
import { loadTestConversation } from "./actions";
import { Playground } from "./playground";

// Server Action trên trang này có thể gọi AI / nền tảng nhắn tin (Vercel mặc định giới hạn thời gian chạy).
export const maxDuration = 60;

export const metadata = { title: "Chat thử" };

export default async function PlaygroundPage() {
  const user = await requireUser();
  const [bot, cfg, latest] = await Promise.all([
    getDefaultBot(),
    getOpenRouterConfig(),
    db.query.conversations.findFirst({
      where: and(eq(schema.conversations.isTest, true), eq(schema.conversations.assignedTo, user.id)),
      orderBy: desc(schema.conversations.lastMessageAt),
      columns: { id: true },
    }),
  ]);
  const messages = latest ? await loadTestConversation(latest.id) : null;

  return (
    <>
      <PageHeader
        title="Chat thử"
        description="Nhắn như một khách hàng. Câu nào bot trả lời chưa đúng, bấm “Sửa câu trả lời” để dạy lại."
      />
      {!cfg && <NotConfiguredBanner isAdmin={user.role === "admin"} />}
      <Playground
        botName={bot.name}
        model={bot.model}
        initialConversationId={latest?.id ?? null}
        initialMessages={messages ?? []}
      />
    </>
  );
}
