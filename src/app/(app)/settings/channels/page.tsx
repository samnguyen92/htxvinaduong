import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { appUrl, readConfig, webhookUrl } from "@/lib/channels/store";
import type { FacebookConfig, TelegramConfig, WebConfig, ZaloBotConfig, ZaloConfig } from "@/lib/channels/types";
import { PageHeader } from "@/components/page-header";
import { ChannelsBoard, type Views } from "./channels-board";

// Server Action trên trang này có thể gọi AI / nền tảng nhắn tin (Vercel mặc định giới hạn thời gian chạy).
export const maxDuration = 60;

export const metadata = { title: "Kênh kết nối" };

export default async function Page(props: PageProps<"/settings/channels">) {
  await requireAdmin();
  const { ok, error } = await props.searchParams;
  const bot = await getDefaultBot();
  const rows = await db.query.channels.findMany({ where: eq(schema.channels.botId, bot.id) });

  const views: Views = {};
  for (const c of rows) {
    const base = {
      id: c.id,
      name: c.name,
      status: c.status,
      statusMessage: c.statusMessage,
      enabled: c.enabled,
      webhookUrl: webhookUrl(c.type, c.webhookKey),
    };
    switch (c.type) {
      case "telegram": {
        const cfg = readConfig(c) as TelegramConfig;
        views.telegram = { ...base, type: "telegram", botUsername: cfg.botUsername ?? null };
        break;
      }
      case "zalo_bot": {
        const cfg = readConfig(c) as ZaloBotConfig;
        views.zalo_bot = { ...base, type: "zalo_bot", botName: cfg.botName ?? null };
        break;
      }
      case "facebook": {
        const cfg = readConfig(c) as FacebookConfig;
        views.facebook = {
          ...base,
          type: "facebook",
          pageName: cfg.pageName ?? null,
          verifyToken: cfg.verifyToken,
          hasAppSecret: !!cfg.appSecret,
        };
        break;
      }
      case "zalo": {
        const cfg = readConfig(c) as ZaloConfig;
        views.zalo = {
          ...base,
          type: "zalo",
          appId: cfg.appId,
          oaName: cfg.oaName ?? null,
          authorized: !!cfg.refreshToken,
          hasOaSecret: !!cfg.oaSecretKey,
        };
        break;
      }
      case "web": {
        const cfg = readConfig(c) as WebConfig;
        views.web = {
          ...base,
          type: "web",
          key: c.webhookKey,
          title: cfg.title,
          color: cfg.color,
          allowedOrigins: cfg.allowedOrigins ?? [],
        };
        break;
      }
    }
  }

  const url = appUrl();
  return (
    <>
      <PageHeader
        title="Kênh kết nối"
        description="Kết nối bot với Zalo OA, Zalo Bot, Facebook Messenger, Telegram và website. Làm theo hướng dẫn trong từng thẻ."
      />
      <ChannelsBoard
        channels={views}
        appUrl={url}
        isPublic={url.startsWith("https://")}
        flash={{ ok: typeof ok === "string" ? ok : null, error: typeof error === "string" ? error : null }}
      />
    </>
  );
}
