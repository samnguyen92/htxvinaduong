import "server-only";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { after } from "next/server";
import { generateReply } from "@/lib/ai/engine";
import { analyzeConversation, customerAsksForHuman } from "@/lib/ai/analyze";
import { cannedMessages } from "@/lib/ai/messages";
import { resolveLang, type Lang } from "@/lib/lang";
import { notifyConversation } from "@/lib/push";
import * as facebook from "./facebook";
import { readConfig, setStatus, splitMessage } from "./store";
import * as telegram from "./telegram";
import {
  MAX_MESSAGE_LENGTH,
  type FacebookConfig,
  type IncomingMessage,
  type TelegramConfig,
  type ZaloBotConfig,
  type ZaloConfig,
} from "./types";
import * as zalo from "./zalo";
import * as zaloBot from "./zalo-bot";

/** Gửi tin nhắn văn bản tới khách trên kênh tương ứng. Kênh web không cần gửi (widget tự tải tin mới). */
export async function sendToChannel(channel: Channel, externalUserId: string, text: string) {
  const parts = splitMessage(text, MAX_MESSAGE_LENGTH[channel.type]);
  switch (channel.type) {
    case "telegram": {
      const cfg = readConfig(channel) as TelegramConfig;
      for (const p of parts) await telegram.sendText(cfg, externalUserId, p);
      break;
    }
    case "zalo_bot": {
      const cfg = readConfig(channel) as ZaloBotConfig;
      for (const p of parts) await zaloBot.sendText(cfg, externalUserId, p);
      break;
    }
    case "facebook": {
      const cfg = readConfig(channel) as FacebookConfig;
      for (const p of parts) await facebook.sendText(cfg, externalUserId, p);
      break;
    }
    case "zalo": {
      const cfg = readConfig(channel) as ZaloConfig;
      const token = await zalo.getAccessToken(channel.id, cfg);
      for (const p of parts) await zalo.sendText(token, externalUserId, p);
      break;
    }
    case "web":
      break;
  }
}

async function showTyping(channel: Channel, externalUserId: string) {
  if (channel.type === "telegram") await telegram.sendTyping(readConfig(channel) as TelegramConfig, externalUserId);
  if (channel.type === "zalo_bot") await zaloBot.sendTyping(readConfig(channel) as ZaloBotConfig, externalUserId);
  if (channel.type === "facebook") await facebook.sendTyping(readConfig(channel) as FacebookConfig, externalUserId);
}

async function fetchProfile(channel: Channel, externalUserId: string) {
  try {
    if (channel.type === "facebook") return await facebook.getProfile(readConfig(channel) as FacebookConfig, externalUserId);
    if (channel.type === "zalo") {
      const cfg = readConfig(channel) as ZaloConfig;
      return await zalo.getProfile(await zalo.getAccessToken(channel.id, cfg), externalUserId);
    }
  } catch {
    /* không bắt buộc */
  }
  return undefined;
}

async function upsertContact(channel: Channel, msg: IncomingMessage) {
  const existing = await db.query.contacts.findFirst({
    where: and(eq(schema.contacts.channelId, channel.id), eq(schema.contacts.externalId, msg.externalUserId)),
  });
  // Người giới thiệu: lần bấm link sau cùng được tính.
  const referral = msg.referralCode ? { ref: msg.referralCode, refAt: new Date().toISOString() } : null;
  if (existing) {
    const meta = (existing.metadata ?? {}) as Record<string, unknown>;
    const newRef = referral && meta.ref !== referral.ref;
    if ((msg.profile?.name && msg.profile.name !== existing.name) || newRef) {
      await db
        .update(schema.contacts)
        .set({
          ...(msg.profile?.name ? { name: msg.profile.name } : {}),
          ...(newRef ? { metadata: { ...meta, ...referral } } : {}),
        })
        .where(eq(schema.contacts.id, existing.id));
    }
    return existing;
  }
  const profile = msg.profile?.name ? msg.profile : await fetchProfile(channel, msg.externalUserId);
  const [row] = await db
    .insert(schema.contacts)
    .values({
      channelId: channel.id,
      externalId: msg.externalUserId,
      name: profile?.name,
      avatarUrl: profile?.avatarUrl,
      ...(referral ? { metadata: referral } : {}),
    })
    .onConflictDoUpdate({
      target: [schema.contacts.channelId, schema.contacts.externalId],
      set: { updatedAt: new Date() },
    })
    .returning();
  return row!;
}

async function openConversation(channel: Channel, contactId: string) {
  const existing = await db.query.conversations.findFirst({
    where: and(eq(schema.conversations.contactId, contactId), ne(schema.conversations.status, "closed")),
    orderBy: desc(schema.conversations.lastMessageAt),
  });
  if (existing) return existing;
  const [row] = await db
    .insert(schema.conversations)
    .values({ botId: channel.botId, channelId: channel.id, contactId })
    .returning();
  return row!;
}

/**
 * Chuyển hội thoại cho nhân viên: hội thoại sang trạng thái "Chờ tiếp nhận" và nhân viên được báo.
 * Bot VẪN trả lời khách cho tới khi một nhân viên bấm "Tiếp nhận" (hoặc nhắn cho khách).
 * Chỉ áp dụng cho hội thoại bot đang trả lời: đã chờ hoặc đã có người nhận thì bỏ qua.
 */
export async function handOff(
  conversationId: string,
  reason: string,
  note = `Chuyển cho nhân viên: ${reason}`,
  /** Lần phân tích hội thoại đang chạy: nhóm nhận báo lọc theo nhóm khách sẽ chờ kết quả. */
  analysis?: Promise<unknown>,
) {
  const now = new Date();
  const updated = await db
    .update(schema.conversations)
    .set({ status: "waiting", handoffAt: now, remindedAt: null, updatedAt: now })
    .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.status, "bot")))
    .returning({ id: schema.conversations.id });
  if (!updated.length) return;
  await db.insert(schema.messages).values({ conversationId, role: "system", content: note });
  // Báo nhân viên sau khi phản hồi webhook, không làm chậm tin trả lời khách.
  after(() => notifyConversation(conversationId, "handoff", reason, analysis));
}

/** Phân tích hội thoại chạy nền. Trả về promise xong khi phân tích xong (không bao giờ lỗi). */
function scheduleAnalysis(conversationId: string): Promise<void> {
  return new Promise((resolve) => {
    after(async () => {
      try {
        await analyzeConversation(conversationId);
      } catch (e) {
        console.error("[analyze] Lỗi phân tích hội thoại:", e);
      } finally {
        resolve();
      }
    });
  });
}

/** Ngôn ngữ khách đang dùng, xét các tin nhắn gần nhất (mới nhất trước). */
async function conversationLang(conversationId: string, hint?: Lang) {
  const rows = await db
    .select({ content: schema.messages.content })
    .from(schema.messages)
    .where(and(eq(schema.messages.conversationId, conversationId), eq(schema.messages.role, "user")))
    .orderBy(desc(schema.messages.createdAt))
    .limit(6);
  return resolveLang(
    rows.map((r) => r.content),
    hint,
  );
}

export type ProcessResult = { conversationId: string; reply?: string; skipped?: "duplicate" | "human" | "disabled" };

/**
 * Xử lý một tin nhắn khách gửi đến: lưu khách, hội thoại, tin nhắn; sinh câu trả lời và gửi lại.
 * Gọi trong after() để webhook phản hồi nhanh cho nền tảng.
 */
export async function processIncoming(channel: Channel, msg: IncomingMessage): Promise<ProcessResult> {
  const contact = await upsertContact(channel, msg);
  const conv = await openConversation(channel, contact.id);

  const inserted = await db
    .insert(schema.messages)
    .values({
      conversationId: conv.id,
      role: "user",
      content: msg.text,
      externalId: msg.externalMessageId ?? null,
    })
    .onConflictDoNothing()
    .returning({ id: schema.messages.id });
  if (!inserted.length) return { conversationId: conv.id, skipped: "duplicate" };

  await db
    .update(schema.conversations)
    .set({ lastMessageAt: sql`now()`, unreadCount: sql`${schema.conversations.unreadCount} + 1` })
    .where(eq(schema.conversations.id, conv.id));

  const analysis = msg.isStart ? undefined : scheduleAnalysis(conv.id);
  if (!channel.enabled) return { conversationId: conv.id, skipped: "disabled" };
  // Nhân viên đã tiếp nhận hội thoại này: bot im lặng.
  if (conv.status === "human") {
    if (!msg.isStart) after(() => notifyConversation(conv.id, "message"));
    return { conversationId: conv.id, skipped: "human" };
  }

  const bot = await db.query.bots.findFirst({ where: eq(schema.bots.id, channel.botId) });
  if (!bot || !bot.active) return { conversationId: conv.id, skipped: "disabled" };

  let reply: string;
  let meta: Partial<typeof schema.messages.$inferInsert> = {};
  let handoffReason: string | null = null;
  // Ngôn ngữ cho câu trả lời soạn sẵn: theo tin khách vừa viết (tin /start thì theo gợi ý), mặc định tiếng Việt.
  const lang = msg.isStart ? (msg.langHint ?? "vi") : await conversationLang(conv.id, msg.langHint);
  const canned = cannedMessages(bot, lang);
  if (msg.isStart && canned.welcome) {
    reply = canned.welcome;
  } else if (customerAsksForHuman(msg.text)) {
    reply = conv.status === "waiting" ? canned.alreadyWaiting : canned.handoff;
    handoffReason = "khách yêu cầu gặp nhân viên";
  } else {
    await showTyping(channel, msg.externalUserId);
    try {
      const r = await generateReply(bot, conv.id, { langHint: msg.langHint });
      reply = r.content;
      if (r.handoff) handoffReason = "bot đánh giá cần nhân viên hỗ trợ (khách sẵn sàng chốt, phàn nàn hoặc bot thiếu thông tin)";
      meta = {
        sources: r.sources,
        model: r.model,
        tokensIn: r.tokensIn,
        tokensOut: r.tokensOut,
        costUsd: r.costUsd?.toString(),
        latencyMs: r.latencyMs,
        missingInfo: r.missingInfo,
      };
    } catch (e) {
      console.error("[bot] Lỗi sinh câu trả lời:", e);
      // Không để khách chờ trong im lặng: chuyển nhân viên.
      reply = conv.status === "waiting" ? canned.busy : (lang === "en" ? bot.handoffMessageEn : bot.handoffMessage) || canned.busy;
      await handOff(
        conv.id,
        "bot gặp lỗi khi trả lời",
        `Bot gặp lỗi và đã chuyển cho nhân viên: ${e instanceof Error ? e.message : String(e)}`,
        analysis,
      );
    }
  }

  await db.insert(schema.messages).values({ conversationId: conv.id, role: "bot", content: reply, ...meta });
  await db.update(schema.conversations).set({ lastMessageAt: sql`now()` }).where(eq(schema.conversations.id, conv.id));
  if (conv.status === "waiting") {
    // Đang chờ nhân viên: bot vẫn trả lời, đồng thời báo nhân viên là khách nhắn thêm.
    if (!msg.isStart) after(() => notifyConversation(conv.id, "message"));
  } else if (handoffReason) {
    await handOff(conv.id, handoffReason, undefined, analysis);
  }

  try {
    await sendToChannel(channel, msg.externalUserId, reply);
    if (channel.status !== "connected") await setStatus(channel.id, "connected");
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[${channel.type}] Gửi tin nhắn thất bại:`, message);
    await setStatus(channel.id, "error", `Gửi tin nhắn thất bại: ${message}`);
    await db.insert(schema.messages).values({
      conversationId: conv.id,
      role: "system",
      content: `Không gửi được câu trả lời tới khách: ${message}`,
    });
  }
  return { conversationId: conv.id, reply };
}
