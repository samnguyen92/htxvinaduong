import { sql } from "drizzle-orm";
import { db } from "@/db";
import { appUrl } from "@/lib/channels/store";

export const dynamic = "force-dynamic";

const REQUIRED = ["DATABASE_URL", "SESSION_PASSWORD", "ENCRYPTION_KEY", "APP_URL"] as const;

/**
 * Kiểm tra nhanh sau khi triển khai: biến môi trường, kết nối CSDL, pgvector, migration.
 * Chỉ trả về đạt/không đạt và TÊN biến còn thiếu, không bao giờ trả về giá trị bí mật.
 */
export async function GET() {
  const missingEnv = REQUIRED.filter((k) => !process.env[k]);
  const checks: Record<string, { ok: boolean; detail?: string }> = {
    env: missingEnv.length ? { ok: false, detail: `Thiếu biến: ${missingEnv.join(", ")}` } : { ok: true },
    sessionPassword: { ok: (process.env.SESSION_PASSWORD?.length ?? 0) >= 32, detail: "SESSION_PASSWORD cần ≥ 32 ký tự" },
    encryptionKey: {
      ok: Buffer.from(process.env.ENCRYPTION_KEY ?? "", "base64").length === 32,
      detail: "ENCRYPTION_KEY phải là 32 byte dạng base64 (openssl rand -base64 32)",
    },
    https: { ok: appUrl().startsWith("https://"), detail: `APP_URL hiện là ${appUrl()}` },
  };

  try {
    const [row] = (await db.execute(sql`
      select
        (select count(*) from pg_extension where extname = 'vector')::int as vector,
        (select count(*) from users where role = 'admin' and active)::int as admins,
        (select count(*) from bots)::int as bots,
        (select count(*) from settings where key = 'openrouter')::int as openrouter
    `)) as unknown as { vector: number; admins: number; bots: number; openrouter: number }[];
    checks.database = { ok: true };
    checks.pgvector = { ok: row!.vector > 0, detail: "Chưa bật extension vector: chạy npm run db:migrate" };
    checks.seed = { ok: row!.admins > 0 && row!.bots > 0, detail: "Chưa có admin/bot: chạy npm run db:seed" };
    checks.openrouter = { ok: row!.openrouter > 0, detail: "Chưa nhập OpenRouter API key (Cài đặt → AI & Model)" };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    checks.database = {
      ok: false,
      detail: /relation .* does not exist/.test(msg)
        ? "Chưa có bảng: chạy npm run db:migrate"
        : "Không kết nối được CSDL: kiểm tra DATABASE_URL",
    };
  }

  // Chỉ giữ detail cho mục chưa đạt.
  for (const c of Object.values(checks)) if (c.ok) delete c.detail;
  const ok = Object.values(checks).every((c) => c.ok);
  return Response.json({ ok, checks }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
