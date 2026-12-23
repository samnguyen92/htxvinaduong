import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { appUrl, findChannelByKey, readConfig } from "@/lib/channels/store";
import type { WebConfig } from "@/lib/channels/types";
import { cannedMessages } from "@/lib/ai/messages";
import { REF_CODE_RE } from "@/lib/members-shared";
import { WidgetChat } from "./widget-chat";

export const metadata = { title: "Chat", robots: { index: false } };

function originAllowed(cfg: WebConfig, origin: string | undefined) {
  if (!cfg.allowedOrigins?.length) return true;
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname;
    // Website của chính hệ thống luôn được phép.
    if (host === new URL(appUrl()).hostname) return true;
    return cfg.allowedOrigins.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export default async function WidgetPage(props: PageProps<"/w/[key]">) {
  const { key } = await props.params;
  const { origin, preview, lang: langParam, ref } = await props.searchParams;
  const lang = langParam === "en" ? "en" : "vi";
  const channel = await findChannelByKey("web", key);
  if (!channel || !channel.enabled) notFound();

  const cfg = readConfig(channel) as WebConfig;
  const isPreview = preview === "1";
  if (!isPreview && !originAllowed(cfg, typeof origin === "string" ? origin : undefined)) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        {lang === "en" ? "This website is not allowed to use the chat." : "Website này chưa được phép dùng khung chat."}
      </p>
    );
  }
  const bot = await db.query.bots.findFirst({ where: eq(schema.bots.id, channel.botId) });

  return (
    <WidgetChat
      channelKey={key}
      lang={lang}
      title={lang === "en" ? "Vinaduong Transport Cooperative" : cfg.title || "HTX Vận tải Vinaduong"}
      color={cfg.color || "#d71f26"}
      welcome={bot ? cannedMessages(bot, lang).welcome : null}
      embedded={!isPreview}
      referralCode={typeof ref === "string" && REF_CODE_RE.test(ref) ? ref : undefined}
    />
  );
}
