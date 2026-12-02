import "server-only";
import { EMBEDDING_DIMENSIONS } from "@/db/schema";

const BASE = "https://openrouter.ai/api/v1";

function headers(apiKey: string) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    // OpenRouter dùng 2 header này để hiển thị tên ứng dụng trong trang thống kê.
    "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
    "X-Title": "Vinaduong CSKH",
  };
}

export class OpenRouterError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

async function request<T>(apiKey: string, path: string, body?: unknown, timeoutMs = 60_000): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: body ? "POST" : "GET",
    headers: headers(apiKey),
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new OpenRouterError(`OpenRouter trả về dữ liệu không hợp lệ (HTTP ${res.status})`, res.status);
  }
  const err = (json as { error?: { message?: string } }).error;
  if (!res.ok || err) {
    const msg = err?.message ?? `HTTP ${res.status}`;
    if (res.status === 401) throw new OpenRouterError("API key OpenRouter không hợp lệ hoặc đã bị thu hồi", 401);
    if (res.status === 402) throw new OpenRouterError("Tài khoản OpenRouter đã hết credit, vui lòng nạp thêm", 402);
    throw new OpenRouterError(`OpenRouter: ${msg}`, res.status);
  }
  return json as T;
}

// ---------- Chat ----------

export type ChatContent =
  | string
  | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: ChatContent };

export type ChatResult = {
  content: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  costUsd: number | null;
};

export async function chatCompletion(
  apiKey: string,
  opts: { model: string; messages: ChatMessage[]; temperature?: number; maxTokens?: number; json?: boolean },
): Promise<ChatResult> {
  type Resp = {
    model: string;
    choices: { message: { content: string | null } }[];
    usage?: { prompt_tokens: number; completion_tokens: number; cost?: number };
  };
  const data = await request<Resp>(
    apiKey,
    "/chat/completions",
    {
      model: opts.model,
      messages: opts.messages,
      temperature: opts.temperature,
      max_tokens: opts.maxTokens ?? 1024,
      usage: { include: true },
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    },
    90_000,
  );
  const content = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!content) throw new OpenRouterError("Model không trả về nội dung");
  return {
    content,
    model: data.model ?? opts.model,
    tokensIn: data.usage?.prompt_tokens ?? 0,
    tokensOut: data.usage?.completion_tokens ?? 0,
    costUsd: data.usage?.cost ?? null,
  };
}

// ---------- Embeddings ----------

export async function embed(apiKey: string, model: string, inputs: string[]): Promise<number[][]> {
  if (inputs.length === 0) return [];
  type Resp = { data: { embedding: number[]; index: number }[] };
  const out: number[][] = [];
  // Chia lô để tránh request quá lớn.
  for (let i = 0; i < inputs.length; i += 64) {
    const batch = inputs.slice(i, i + 64);
    const data = await request<Resp>(apiKey, "/embeddings", {
      model,
      input: batch,
      // Các model text-embedding-3 hỗ trợ rút gọn số chiều; model khác sẽ bỏ qua tham số này.
      dimensions: EMBEDDING_DIMENSIONS,
    });
    const sorted = [...data.data].sort((a, b) => a.index - b.index);
    for (const d of sorted) {
      if (d.embedding.length !== EMBEDDING_DIMENSIONS) {
        throw new OpenRouterError(
          `Model embedding "${model}" trả về ${d.embedding.length} chiều, hệ thống cần ${EMBEDDING_DIMENSIONS}. Hãy chọn openai/text-embedding-3-small.`,
        );
      }
      out.push(d.embedding);
    }
  }
  return out;
}

export async function embedOne(apiKey: string, model: string, input: string) {
  const [v] = await embed(apiKey, model, [input]);
  return v!;
}

// ---------- Models & key ----------

export type ModelInfo = {
  id: string;
  name: string;
  contextLength: number;
  promptPrice: number; // USD / 1 triệu token
  completionPrice: number;
  vision: boolean;
};

export async function listChatModels(): Promise<ModelInfo[]> {
  type Resp = {
    data: {
      id: string;
      name: string;
      context_length: number;
      pricing: { prompt: string; completion: string };
      architecture: { input_modalities: string[]; output_modalities: string[] };
    }[];
  };
  // Danh sách model là dữ liệu công khai (~vài MB), giữ trong bộ nhớ 1 giờ.
  if (modelsCache && modelsCache.expires > Date.now()) return modelsCache.data;
  const res = await fetch(`${BASE}/models`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new OpenRouterError("Không tải được danh sách model từ OpenRouter");
  const json = (await res.json()) as Resp;
  const data = json.data
    .filter((m) => m.architecture.output_modalities.includes("text") && !m.id.endsWith(":batch"))
    .map((m) => ({
      id: m.id,
      name: m.name,
      contextLength: m.context_length,
      promptPrice: Number(m.pricing.prompt) * 1e6,
      completionPrice: Number(m.pricing.completion) * 1e6,
      vision: m.architecture.input_modalities.includes("image"),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  modelsCache = { data, expires: Date.now() + 3600_000 };
  return data;
}

let modelsCache: { data: ModelInfo[]; expires: number } | null = null;

export type KeyInfo = { label: string; usage: number; limit: number | null; limitRemaining: number | null };

export async function getKeyInfo(apiKey: string): Promise<KeyInfo> {
  type Resp = { data: { label: string; usage: number; limit: number | null; limit_remaining: number | null } };
  const { data } = await request<Resp>(apiKey, "/key", undefined, 15_000);
  return { label: data.label, usage: data.usage, limit: data.limit, limitRemaining: data.limit_remaining };
}
