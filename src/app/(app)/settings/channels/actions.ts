"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { appUrl, randomKey, readConfig, sealConfig, setStatus, updateConfig, webhookUrl } from "@/lib/channels/store";
import type {
  ChannelConfigMap,
  ChannelType,
  FacebookConfig,
  TelegramConfig,
  ZaloBotConfig,
  ZaloConfig,
} from "@/lib/channels/types";
import * as telegram from "@/lib/channels/telegram";
import * as facebook from "@/lib/channels/facebook";
import * as zalo from "@/lib/channels/zalo";
import * as zaloBot from "@/lib/channels/zalo-bot";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Lỗi không xác định");

function done(result: ActionResult): ActionResult {
  revalidatePath("/settings/channels");
  revalidatePath("/dashboard");
  // Website công khai tự nhúng khung chat của kênh web: làm mới để bật/tắt theo kênh.
  revalidatePath("/", "layout");
  return result;
}

/** Mỗi loại kênh chỉ có một kênh cho bot mặc định: lấy kênh cũ hoặc tạo mới. */
async function upsertChannel<T extends ChannelType>(
  type: T,
  name: string,
  build: (prev: Partial<ChannelConfigMap[T]>) => ChannelConfigMap[T],
): Promise<{ channel: Channel; config: ChannelConfigMap[T] }> {
  const bot = await getDefaultBot();
  const existing = await db.query.channels.findFirst({
    where: and(eq(schema.channels.botId, bot.id), eq(schema.channels.type, type)),
  });
  const prev = (existing ? readConfig(existing) : {}) as Partial<ChannelConfigMap[T]>;
  const config = build(prev);
  if (existing) {
    const [channel] = await db
      .update(schema.channels)
      .set({ name, config: sealConfig(config), updatedAt: new Date() })
      .where(eq(schema.channels.id, existing.id))
      .returning();
    return { channel, config };
  }
  const [channel] = await db
    .insert(schema.channels)
    .values({ botId: bot.id, type, name, config: sealConfig(config), webhookKey: randomKey(), status: "disconnected" })
    .returning();
  return { channel, config };
}

async function getChannel(id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return null;
  return (await db.query.channels.findFirst({ where: eq(schema.channels.id, parsed.data) })) ?? null;
}

/** Hệ thống cần địa chỉ HTTPS công khai để nền tảng gửi webhook về. */
function publicUrlProblem() {
  const url = appUrl();
  if (!url.startsWith("https://")) {
    return `APP_URL hiện là ${url}. Telegram, Facebook, Zalo OA và Zalo Bot chỉ gửi tin nhắn tới địa chỉ HTTPS công khai, hãy đặt APP_URL là tên miền thật của hệ thống.`;
  }
  return null;
}

// ---------- Telegram ----------

export async function saveTelegram(_prev: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const botToken = String(fd.get("botToken") ?? "").trim();
  if (!/^\d+:[\w-]{30,}$/.test(botToken)) return { ok: false, error: "Bot token không đúng định dạng (dạng 123456:ABC…)" };

  let me;
  try {
    me = await telegram.getMe(botToken);
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
  const { channel, config } = await upsertChannel("telegram", `@${me.username}`, (prev) => ({
    botToken,
    secretToken: prev.secretToken ?? randomKey(24),
    botUsername: me.username,
  }));

  const problem = publicUrlProblem();
  if (problem) {
    await setStatus(channel.id, "error", problem);
    return done({ ok: true, message: `Đã lưu bot @${me.username}. Chưa đăng ký webhook vì chưa có địa chỉ HTTPS.` });
  }
  try {
    await telegram.setWebhook(config, webhookUrl("telegram", channel.webhookKey));
    await setStatus(channel.id, "connected");
    return done({ ok: true, message: `Đã kết nối bot @${me.username}` });
  } catch (e) {
    await setStatus(channel.id, "error", errMsg(e));
    return done({ ok: false, error: errMsg(e) });
  }
}

// ---------- Zalo Bot ----------

export async function saveZaloBot(_prev: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const botToken = String(fd.get("botToken") ?? "").trim();
  if (!/^\d+:\S{10,}$/.test(botToken)) return { ok: false, error: "Bot token không đúng định dạng (dạng 123456789:abc…)" };

  let me;
  try {
    me = await zaloBot.getMe(botToken);
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
  const { channel, config } = await upsertChannel("zalo_bot", me.account_name, (prev) => ({
    botToken,
    // Chỉ dùng chữ và số để chắc chắn Zalo chấp nhận (8–256 ký tự).
    secretToken: prev.secretToken ?? randomBytes(20).toString("hex"),
    botName: me.account_name,
    botId: String(me.id),
  }));

  const problem = publicUrlProblem();
  if (problem) {
    await setStatus(channel.id, "error", problem);
    return done({ ok: true, message: `Đã lưu bot ${me.account_name}. Chưa đăng ký webhook vì chưa có địa chỉ HTTPS.` });
  }
  try {
    const verification = await zaloBot.setWebhook(config, webhookUrl("zalo_bot", channel.webhookKey));
    const failed = zaloBot.describeVerification(verification);
    if (failed) throw new Error(failed);
    await setStatus(channel.id, "connected");
    return done({ ok: true, message: `Đã kết nối Zalo Bot ${me.account_name}` });
  } catch (e) {
    await setStatus(channel.id, "error", errMsg(e));
    return done({ ok: false, error: errMsg(e) });
  }
}

// ---------- Facebook ----------

export async function saveFacebook(_prev: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const pageAccessToken = String(fd.get("pageAccessToken") ?? "").trim();
  const appSecretInput = String(fd.get("appSecret") ?? "").trim();
  if (pageAccessToken.length < 50) return { ok: false, error: "Page Access Token có vẻ chưa đầy đủ" };

  let page;
  try {
    page = await facebook.getPage({ pageAccessToken });
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }

  let missingSecret = false;
  const { channel, config } = await upsertChannel("facebook", page.name, (prev) => {
    const appSecret = appSecretInput || prev.appSecret || "";
    missingSecret = !/^[a-f0-9]{32}$/i.test(appSecret);
    return {
      pageId: page.id,
      pageName: page.name,
      pageAccessToken,
      appSecret,
      verifyToken: prev.verifyToken ?? randomKey(16),
    };
  });
  if (missingSecret) {
    await setStatus(channel.id, "error", "Thiếu hoặc sai App Secret (32 ký tự)");
    return done({ ok: false, error: "App Secret phải gồm 32 ký tự (trong Cài đặt ứng dụng → Thông tin cơ bản)" });
  }
  try {
    await facebook.subscribePage(config);
    await setStatus(channel.id, "connected");
    return done({ ok: true, message: `Đã kết nối trang "${page.name}". Nhớ hoàn tất bước cấu hình Webhook trên Meta.` });
  } catch (e) {
    await setStatus(channel.id, "error", errMsg(e));
    return done({ ok: false, error: errMsg(e) });
  }
}

// ---------- Zalo ----------

export async function saveZalo(_prev: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const appId = String(fd.get("appId") ?? "").trim();
  const appSecretInput = String(fd.get("appSecret") ?? "").trim();
  const oaSecretInput = String(fd.get("oaSecretKey") ?? "").trim();
  if (!/^\d{6,25}$/.test(appId)) return { ok: false, error: "App ID của Zalo là một dãy số" };

  let missingSecret = false;
  const { channel } = await upsertChannel("zalo", "Zalo OA", (prev) => {
    const appSecret = appSecretInput || prev.appSecret || "";
    missingSecret = appSecret.length < 10;
    const sameApp = prev.appId === appId;
    return {
      ...(sameApp ? prev : {}),
      appId,
      appSecret,
      oaSecretKey: oaSecretInput || (sameApp ? prev.oaSecretKey : undefined),
    } as ZaloConfig;
  });
  if (missingSecret) return done({ ok: false, error: "Vui lòng nhập Secret Key của ứng dụng" });
  const cfg = readConfig(channel) as ZaloConfig;
  if (!cfg.accessToken) await setStatus(channel.id, "disconnected", "Bấm “Kết nối với Zalo” để cấp quyền cho OA");
  return done({ ok: true, message: "Đã lưu thông tin ứng dụng Zalo" });
}

/** Tạo đường dẫn cấp quyền OA (OAuth v4 + PKCE). */
export async function startZaloAuth(channelId: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  await requireAdmin();
  const channel = await getChannel(channelId);
  if (!channel || channel.type !== "zalo") return { ok: false, error: "Không tìm thấy kênh Zalo" };
  const cfg = readConfig(channel) as ZaloConfig;
  const { verifier, challenge } = zalo.createPkce();
  await updateConfig<"zalo">(channel.id, { pendingCodeVerifier: verifier });
  return {
    ok: true,
    url: zalo.permissionUrl(cfg, `${appUrl()}/api/channels/zalo/callback`, challenge, channel.id),
  };
}

// ---------- Website ----------

const WebSchema = z.object({
  title: z.string().trim().min(2, "Nhập tên hiển thị").max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Màu dạng #RRGGBB"),
  allowedOrigins: z.string().max(1000),
});

export async function saveWeb(_prev: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = WebSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const allowedOrigins = parsed.data.allowedOrigins
    .split(/[\s,]+/)
    .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/:].*$/, ""))
    .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) || d === "localhost");
  const { channel } = await upsertChannel("web", parsed.data.title, () => ({
    title: parsed.data.title,
    color: parsed.data.color,
    allowedOrigins: [...new Set(allowedOrigins)],
  }));
  await setStatus(channel.id, "connected");
  return done({ ok: true, message: "Đã lưu khung chat website" });
}

// ---------- Chung ----------

export async function testChannel(channelId: string): Promise<ActionResult> {
  await requireAdmin();
  const channel = await getChannel(channelId);
  if (!channel) return { ok: false, error: "Không tìm thấy kênh" };
  try {
    let message: string;
    switch (channel.type) {
      case "telegram": {
        const cfg = readConfig(channel) as TelegramConfig;
        const me = await telegram.getMe(cfg.botToken);
        const problem = publicUrlProblem();
        if (problem) throw new Error(problem);
        const expected = webhookUrl("telegram", channel.webhookKey);
        let info = await telegram.getWebhookInfo(cfg.botToken);
        if (!telegram.webhookUpToDate(info, expected)) {
          // Đăng ký lại (sai địa chỉ, hoặc bot kết nối từ bản cũ chưa nhận lượt bấm nút): giữ tin khách chưa giao.
          await telegram.setWebhook(cfg, expected, false);
          info = await telegram.getWebhookInfo(cfg.botToken);
        }
        if (info.last_error_message) throw new Error(`Telegram báo lỗi webhook: ${info.last_error_message}`);
        message = `Bot @${me.username} hoạt động, webhook đã đăng ký`;
        break;
      }
      case "zalo_bot": {
        const cfg = readConfig(channel) as ZaloBotConfig;
        const me = await zaloBot.getMe(cfg.botToken);
        const problem = publicUrlProblem();
        if (problem) throw new Error(problem);
        const expected = webhookUrl("zalo_bot", channel.webhookKey);
        const info = await zaloBot.getWebhookInfo(cfg.botToken);
        if (info.url !== expected) {
          const failed = zaloBot.describeVerification(await zaloBot.setWebhook(cfg, expected));
          if (failed) throw new Error(failed);
        }
        if (me.account_name !== cfg.botName) await updateConfig<"zalo_bot">(channel.id, { botName: me.account_name });
        message = `Zalo Bot ${me.account_name} hoạt động, webhook đã đăng ký`;
        break;
      }
      case "facebook": {
        const cfg = readConfig(channel) as FacebookConfig;
        const page = await facebook.getPage(cfg);
        await facebook.subscribePage(cfg);
        message = `Trang "${page.name}" hoạt động và đã đăng ký nhận tin nhắn`;
        break;
      }
      case "zalo": {
        const cfg = readConfig(channel) as ZaloConfig;
        if (!cfg.refreshToken && !cfg.accessToken) throw new Error("Chưa cấp quyền OA, hãy bấm “Kết nối với Zalo”");
        const token = await zalo.getAccessToken(channel.id, cfg);
        const oa = await zalo.getOaInfo(token);
        if (oa.name !== cfg.oaName) await updateConfig<"zalo">(channel.id, { oaName: oa.name, oaId: oa.oa_id });
        message = `Zalo OA "${oa.name}" hoạt động`;
        break;
      }
      case "web":
        message = "Khung chat website sẵn sàng";
        break;
    }
    await setStatus(channel.id, "connected");
    return done({ ok: true, message });
  } catch (e) {
    await setStatus(channel.id, "error", errMsg(e));
    return done({ ok: false, error: errMsg(e) });
  }
}

export async function setChannelEnabled(channelId: string, enabled: boolean): Promise<ActionResult> {
  await requireAdmin();
  const channel = await getChannel(channelId);
  if (!channel) return { ok: false, error: "Không tìm thấy kênh" };
  await db.update(schema.channels).set({ enabled, updatedAt: new Date() }).where(eq(schema.channels.id, channel.id));
  return done({ ok: true, message: enabled ? "Bot đã bật trả lời trên kênh này" : "Đã tắt bot trên kênh này" });
}

export async function deleteChannel(channelId: string): Promise<ActionResult> {
  await requireAdmin();
  const channel = await getChannel(channelId);
  if (!channel) return { ok: false, error: "Không tìm thấy kênh" };
  if (channel.type === "telegram") {
    const cfg = readConfig(channel) as TelegramConfig;
    await telegram.deleteWebhook(cfg.botToken).catch(() => {});
  }
  if (channel.type === "zalo_bot") {
    const cfg = readConfig(channel) as ZaloBotConfig;
    await zaloBot.deleteWebhook(cfg.botToken).catch(() => {});
  }
  await db.delete(schema.channels).where(eq(schema.channels.id, channel.id));
  return done({ ok: true, message: "Đã xoá kênh" });
}
