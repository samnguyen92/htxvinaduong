// Công cụ dev: đo điểm tương đồng giữa câu hỏi và cặp hỏi-đáp / đoạn tài liệu.
// Dùng: npx tsx scripts/probe-retrieval.ts "câu hỏi"
import "./env";
import { createDecipheriv } from "node:crypto";
import postgres from "postgres";

function decrypt(payload: string) {
  const key = Buffer.from(process.env.ENCRYPTION_KEY!, "base64");
  const buf = Buffer.from(payload, "base64");
  const d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

async function main() {
  const q = process.argv.slice(2).join(" ");
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  const [row] = await sql`select value from settings where key = 'openrouter'`;
  const v = row!.value as { apiKey: string; embeddingModel?: string };
  const res = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: { Authorization: `Bearer ${decrypt(v.apiKey)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: v.embeddingModel ?? "openai/text-embedding-3-small", input: q, dimensions: 1536 }),
  });
  const emb = ((await res.json()) as { data: { embedding: number[] }[] }).data[0]!.embedding;
  const vec = `[${emb.join(",")}]`;
  const qa = await sql`select left(question, 60) q, round((1 - (embedding <=> ${vec}::vector))::numeric, 3) s from qa_pairs where embedding is not null order by s desc`;
  const ch = await sql`select left(content, 60) c, round((1 - (embedding <=> ${vec}::vector))::numeric, 3) s from knowledge_chunks order by s desc`;
  console.log("QA:", qa.map((r) => `${r.s}  ${r.q}`));
  console.log("Chunks:", ch.map((r) => `${r.s}  ${r.c}`));
  await sql.end();
}
main();
