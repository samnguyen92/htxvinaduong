import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { decrypt, encrypt, maskSecret } from "@/lib/crypto";

export const DEFAULT_EMBEDDING_MODEL = "openai/text-embedding-3-small";
const KEY = "openrouter";

type StoredConfig = { apiKey: string; embeddingModel?: string };

export type OpenRouterConfig = { apiKey: string; embeddingModel: string };

/** Cấu hình OpenRouter đã giải mã, hoặc null nếu chưa nhập key. */
export async function getOpenRouterConfig(): Promise<OpenRouterConfig | null> {
  const row = await db.query.settings.findFirst({ where: eq(schema.settings.key, KEY) });
  if (!row) return null;
  const v = row.value as StoredConfig;
  try {
    return {
      apiKey: decrypt(v.apiKey),
      embeddingModel: v.embeddingModel || DEFAULT_EMBEDDING_MODEL,
    };
  } catch {
    // ENCRYPTION_KEY đã đổi → không giải mã được, coi như chưa cấu hình.
    return null;
  }
}

/** Thông tin hiển thị an toàn trên giao diện (key đã che). */
export async function getOpenRouterPublic() {
  const cfg = await getOpenRouterConfig();
  return cfg
    ? { configured: true as const, maskedKey: maskSecret(cfg.apiKey), embeddingModel: cfg.embeddingModel }
    : { configured: false as const, maskedKey: null, embeddingModel: DEFAULT_EMBEDDING_MODEL };
}

export async function saveOpenRouterConfig(patch: { apiKey?: string; embeddingModel?: string }) {
  const current = await db.query.settings.findFirst({ where: eq(schema.settings.key, KEY) });
  const prev = (current?.value ?? {}) as Partial<StoredConfig>;
  const value: StoredConfig = {
    apiKey: patch.apiKey ? encrypt(patch.apiKey) : (prev.apiKey ?? ""),
    embeddingModel: patch.embeddingModel ?? prev.embeddingModel ?? DEFAULT_EMBEDDING_MODEL,
  };
  if (!value.apiKey) throw new Error("Chưa có API key");
  await db
    .insert(schema.settings)
    .values({ key: KEY, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("Chưa cấu hình OpenRouter API key. Vào Cài đặt → AI & Model để nhập key.");
  }
}

export async function requireOpenRouterConfig(): Promise<OpenRouterConfig> {
  const cfg = await getOpenRouterConfig();
  if (!cfg) throw new AiNotConfiguredError();
  return cfg;
}
