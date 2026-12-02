"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { generateReply } from "@/lib/ai/engine";
import type { Source } from "@/lib/ai/engine";

export type ChatMsg = {
  id: string;
  role: "user" | "bot" | "staff" | "system";
  content: string;
  sources: Source[];
  model: string | null;
  latencyMs: number | null;
  costUsd: number | null;
  createdAt: string;
};

type MsgRow = typeof schema.messages.$inferSelect;

function toChatMsg(m: MsgRow): ChatMsg {
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    sources: (m.sources as Source[]) ?? [],
    model: m.model,
    latencyMs: m.latencyMs,
    costUsd: m.costUsd != null ? Number(m.costUsd) : null,
    createdAt: m.createdAt.toISOString(),
  };
}

async function ownTestConversation(conversationId: string, userId: string) {
  return db.query.conversations.findFirst({
    where: and(
      eq(schema.conversations.id, conversationId),
      eq(schema.conversations.isTest, true),
      eq(schema.conversations.assignedTo, userId),
    ),
  });
}

export async function loadTestConversation(conversationId: string) {
  const user = await requireUser();
  const conv = await ownTestConversation(conversationId, user.id);
  if (!conv) return null;
  const rows = await db.query.messages.findMany({
    where: eq(schema.messages.conversationId, conv.id),
    orderBy: asc(schema.messages.createdAt),
  });
  return rows.map(toChatMsg);
}

export async function startTestConversation(): Promise<{ conversationId: string; messages: ChatMsg[] }> {
  const user = await requireUser();
  const bot = await getDefaultBot();
  const [conv] = await db
    .insert(schema.conversations)
    .values({ botId: bot.id, isTest: true, assignedTo: user.id })
    .returning({ id: schema.conversations.id });
  const messages: ChatMsg[] = [];
  if (bot.welcomeMessage) {
    const [m] = await db
      .insert(schema.messages)
      .values({ conversationId: conv!.id, role: "bot", content: bot.welcomeMessage })
      .returning();
    messages.push(toChatMsg(m!));
  }
  return { conversationId: conv!.id, messages };
}

type SendResult =
  | { ok: true; userMessage: ChatMsg; botMessage: ChatMsg }
  | { ok: false; error: string; userMessage?: ChatMsg };

export async function sendTestMessage(conversationId: string, text: string): Promise<SendResult> {
  const user = await requireUser();
  const content = text.trim();
  if (!content) return { ok: false, error: "Tin nhắn trống" };
  if (content.length > 2000) return { ok: false, error: "Tin nhắn quá dài (tối đa 2000 ký tự)" };
  const conv = await ownTestConversation(conversationId, user.id);
  if (!conv) return { ok: false, error: "Không tìm thấy cuộc trò chuyện" };

  const [userRow] = await db
    .insert(schema.messages)
    .values({ conversationId, role: "user", content })
    .returning();
  const userMessage = toChatMsg(userRow!);

  try {
    const bot = await getDefaultBot();
    const reply = await generateReply(bot, conversationId);
    const [botRow] = await db
      .insert(schema.messages)
      .values({
        conversationId,
        role: "bot",
        content: reply.content,
        sources: reply.sources,
        model: reply.model,
        tokensIn: reply.tokensIn,
        tokensOut: reply.tokensOut,
        costUsd: reply.costUsd?.toString(),
        latencyMs: reply.latencyMs,
      })
      .returning();
    await db
      .update(schema.conversations)
      .set({ lastMessageAt: sql`now()` })
      .where(eq(schema.conversations.id, conversationId));
    return { ok: true, userMessage, botMessage: toChatMsg(botRow!) };
  } catch (e) {
    return { ok: false, userMessage, error: e instanceof Error ? e.message : "Bot gặp lỗi khi trả lời" };
  }
}

/** Sinh lại câu trả lời cho một tin nhắn của bot (sau khi đã sửa/thêm kiến thức). */
export async function regenerateMessage(
  messageId: string,
): Promise<{ ok: true; message: ChatMsg } | { ok: false; error: string }> {
  const user = await requireUser();
  const msg = await db.query.messages.findFirst({ where: eq(schema.messages.id, messageId) });
  if (!msg || msg.role !== "bot") return { ok: false, error: "Không tìm thấy tin nhắn" };
  const conv = await ownTestConversation(msg.conversationId, user.id);
  if (!conv) return { ok: false, error: "Không tìm thấy cuộc trò chuyện" };

  try {
    const bot = await getDefaultBot();
    const reply = await generateReply(bot, conv.id, { beforeMessageId: messageId });
    const [row] = await db
      .update(schema.messages)
      .set({
        content: reply.content,
        sources: reply.sources,
        model: reply.model,
        tokensIn: reply.tokensIn,
        tokensOut: reply.tokensOut,
        costUsd: reply.costUsd?.toString(),
        latencyMs: reply.latencyMs,
      })
      .where(eq(schema.messages.id, messageId))
      .returning();
    return { ok: true, message: toChatMsg(row!) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Bot gặp lỗi khi trả lời" };
  }
}

/** Trả lời lại tin nhắn cuối của khách khi lần trước bị lỗi. */
export async function replyToLast(
  conversationId: string,
): Promise<{ ok: true; message: ChatMsg } | { ok: false; error: string }> {
  const user = await requireUser();
  const conv = await ownTestConversation(conversationId, user.id);
  if (!conv) return { ok: false, error: "Không tìm thấy cuộc trò chuyện" };
  try {
    const bot = await getDefaultBot();
    const reply = await generateReply(bot, conversationId);
    const [row] = await db
      .insert(schema.messages)
      .values({
        conversationId,
        role: "bot",
        content: reply.content,
        sources: reply.sources,
        model: reply.model,
        tokensIn: reply.tokensIn,
        tokensOut: reply.tokensOut,
        costUsd: reply.costUsd?.toString(),
        latencyMs: reply.latencyMs,
      })
      .returning();
    return { ok: true, message: toChatMsg(row!) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Bot gặp lỗi khi trả lời" };
  }
}
