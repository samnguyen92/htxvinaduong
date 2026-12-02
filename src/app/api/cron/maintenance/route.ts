import { timingSafeEqual } from "node:crypto";
import { and, eq, inArray, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { processDocument } from "@/lib/ai/knowledge";
import { readConfig, setStatus, updateConfig } from "@/lib/channels/store";
import type { ZaloConfig } from "@/lib/channels/types";
import * as zalo from "@/lib/channels/zalo";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const url = new URL(request.url);
  // Vercel Cron gửi "Authorization: Bearer <CRON_SECRET>"; cron của Hostinger gọi kèm ?key=<CRON_SECRET>.
  const got = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? url.searchParams.get("key") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Việc định kỳ (chạy mỗi ngày):
 * 1. Làm mới token Zalo OA trước khi hết hạn, để refresh token không bị hết hạn khi OA ít tin nhắn.
 * 2. Xử lý lại tài liệu bị kẹt ở trạng thái "đang xử lý" (máy chủ khởi động lại giữa chừng).
 */
export async function GET(request: Request) {
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });
  const report: string[] = [];

  const zaloChannels = await db.query.channels.findMany({ where: eq(schema.channels.type, "zalo") });
  for (const ch of zaloChannels) {
    const cfg = readConfig(ch) as ZaloConfig;
    if (!cfg.refreshToken) continue;
    // Còn hơn 12 giờ thì để lần sau (cron chạy mỗi ngày nên token luôn được làm mới kịp).
    if (cfg.accessTokenExpiresAt && cfg.accessTokenExpiresAt - Date.now() > 12 * 3600_000) {
      report.push(`zalo ${ch.name}: token còn hạn`);
      continue;
    }
    try {
      const t = await zalo.refreshTokens(cfg);
      await updateConfig<"zalo">(ch.id, {
        accessToken: t.accessToken,
        refreshToken: t.refreshToken ?? cfg.refreshToken,
        accessTokenExpiresAt: t.accessTokenExpiresAt,
      });
      await setStatus(ch.id, "connected");
      report.push(`zalo ${ch.name}: đã làm mới token`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await setStatus(ch.id, "error", `Không làm mới được token Zalo: ${msg}. Hãy bấm “Cấp quyền lại”.`);
      report.push(`zalo ${ch.name}: lỗi ${msg}`);
    }
  }

  const stuck = await db.query.knowledgeDocuments.findMany({
    where: and(
      inArray(schema.knowledgeDocuments.status, ["pending", "processing"]),
      lt(schema.knowledgeDocuments.updatedAt, new Date(Date.now() - 15 * 60_000)),
    ),
    columns: { id: true, title: true },
    limit: 10,
  });
  for (const d of stuck) {
    await processDocument(d.id);
    report.push(`tài liệu "${d.title}": đã xử lý lại`);
  }

  return Response.json({ ok: true, report });
}
