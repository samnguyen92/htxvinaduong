import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Channel } from "@/db/schema";
import { decrypt, encrypt } from "@/lib/crypto";
import type { ChannelConfigMap, ChannelType } from "./types";

/** Toàn bộ cấu hình kênh được mã hoá thành một chuỗi: { enc: "..." }. */
type StoredConfig = { enc?: string };

export function readConfig<T extends ChannelType>(channel: Channel & { type: T }): ChannelConfigMap[T];
export function readConfig(channel: Channel): ChannelConfigMap[ChannelType];
export function readConfig(channel: Channel) {
  const stored = channel.config as StoredConfig;
  if (!stored?.enc) return {} as ChannelConfigMap[ChannelType];
  return JSON.parse(decrypt(stored.enc));
}

export function sealConfig(config: object): StoredConfig {
  return { enc: encrypt(JSON.stringify(config)) };
}

export async function updateConfig<T extends ChannelType>(
  channelId: string,
  patch: Partial<ChannelConfigMap[T]>,
) {
  const channel = await db.query.channels.findFirst({ where: eq(schema.channels.id, channelId) });
  if (!channel) throw new Error("Không tìm thấy kênh");
  const next = { ...readConfig(channel), ...patch };
  await db.update(schema.channels).set({ config: sealConfig(next) }).where(eq(schema.channels.id, channelId));
  return next as ChannelConfigMap[T];
}

export async function setStatus(
  channelId: string,
  status: "connected" | "disconnected" | "error",
  statusMessage: string | null = null,
) {
  await db
    .update(schema.channels)
    .set({ status, statusMessage, lastCheckedAt: new Date() })
    .where(eq(schema.channels.id, channelId));
}

export async function findChannelByKey(type: ChannelType, webhookKey: string) {
  const channel = await db.query.channels.findFirst({ where: eq(schema.channels.webhookKey, webhookKey) });
  if (!channel || channel.type !== type) return null;
  return channel;
}

export function randomKey(bytes = 18) {
  return randomBytes(bytes).toString("base64url");
}

/** Địa chỉ công khai của hệ thống. Trên Vercel, nếu chưa đặt APP_URL thì dùng tên miền production của dự án. */
export function appUrl() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = process.env.APP_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}

export function webhookUrl(type: ChannelType, webhookKey: string) {
  return `${appUrl()}/api/webhooks/${type}/${webhookKey}`;
}

/** Cắt tin nhắn dài thành nhiều phần, ưu tiên cắt ở chỗ xuống dòng / hết câu. */
export function splitMessage(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max * 0.5) cut = rest.lastIndexOf(". ", max) + 1;
    if (cut < max * 0.5) cut = rest.lastIndexOf(" ", max);
    if (cut <= 0) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}
