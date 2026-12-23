import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { processIncoming } from "@/lib/channels/inbound";
import { findChannelByKey } from "@/lib/channels/store";
import { REF_CODE_RE, REF_COOKIE } from "@/lib/members-shared";

// Trả lời bằng AI có thể mất vài giây.
export const maxDuration = 60;

const VisitorId = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

/** Giới hạn đơn giản trong bộ nhớ: tối đa 20 tin / 5 phút / khách. */
const hits = new Map<string, number[]>();
function rateLimited(id: string) {
  const now = Date.now();
  const recent = (hits.get(id) ?? []).filter((t) => now - t < 5 * 60_000);
  recent.push(now);
  hits.set(id, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 20;
}

async function loadMessages(channelId: string, visitorId: string, after?: string) {
  const contact = await db.query.contacts.findFirst({
    where: and(eq(schema.contacts.channelId, channelId), eq(schema.contacts.externalId, visitorId)),
    columns: { id: true },
  });
  if (!contact) return [];
  const convs = await db.query.conversations.findMany({
    where: eq(schema.conversations.contactId, contact.id),
    columns: { id: true },
  });
  if (!convs.length) return [];
  const afterDate = after ? new Date(after) : null;
  const rows = await db.query.messages.findMany({
    where: and(
      inArray(
        schema.messages.conversationId,
        convs.map((c) => c.id),
      ),
      inArray(schema.messages.role, ["user", "bot", "staff"]),
      afterDate && !Number.isNaN(afterDate.getTime()) ? gt(schema.messages.createdAt, afterDate) : undefined,
    ),
    orderBy: asc(schema.messages.createdAt),
    columns: { id: true, role: true, content: true, createdAt: true },
    limit: 200,
  });
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/** Lấy lịch sử / tin nhắn mới của khách (widget gọi định kỳ để nhận tin nhân viên trả lời). */
export async function GET(request: Request, ctx: RouteContext<"/api/widget/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("web", key);
  if (!channel || !channel.enabled) return Response.json({ error: "not_found" }, { status: 404 });
  const url = new URL(request.url);
  const visitor = VisitorId.safeParse(url.searchParams.get("visitor"));
  if (!visitor.success) return Response.json({ messages: [] });
  const messages = await loadMessages(channel.id, visitor.data, url.searchParams.get("after") ?? undefined);
  return Response.json({ messages });
}

const PostBody = z.object({
  visitor: VisitorId,
  text: z.string().trim().min(1).max(1000),
  name: z.string().trim().max(80).optional(),
  /** Ngôn ngữ giao diện widget, chỉ là gợi ý: bot vẫn theo ngôn ngữ khách thật sự viết. */
  lang: z.enum(["vi", "en"]).optional().catch(undefined),
  /** Mã thành viên giới thiệu (widget.js chuyển từ cookie của website). */
  ref: z.string().regex(REF_CODE_RE).optional().catch(undefined),
});

/** Mã giới thiệu: widget gửi kèm, hoặc cookie khi khung chat cùng tên miền với website. */
function referralCode(request: Request, fromBody?: string) {
  if (fromBody) return fromBody;
  const m = request.headers.get("cookie")?.match(new RegExp(`(?:^|; )${REF_COOKIE}=([A-Z0-9]{6})(?:;|$)`));
  return m && REF_CODE_RE.test(m[1]!) ? m[1] : undefined;
}

export async function POST(request: Request, ctx: RouteContext<"/api/widget/[key]">) {
  const { key } = await ctx.params;
  const channel = await findChannelByKey("web", key);
  if (!channel || !channel.enabled) return Response.json({ error: "not_found" }, { status: 404 });

  const parsed = PostBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  if (rateLimited(parsed.data.visitor)) {
    const error =
      parsed.data.lang === "en" ? "You're sending messages too fast. Please wait a moment." : "Bạn gửi quá nhanh, vui lòng đợi một chút.";
    return Response.json({ error }, { status: 429 });
  }

  const result = await processIncoming(channel, {
    externalUserId: parsed.data.visitor,
    text: parsed.data.text,
    profile: parsed.data.name ? { name: parsed.data.name } : undefined,
    langHint: parsed.data.lang,
    referralCode: referralCode(request, parsed.data.ref),
  });
  return Response.json({ ok: true, reply: result.reply ?? null, waitingForStaff: result.skipped === "human" });
}
