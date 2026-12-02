import "server-only";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";

/** Hiện tại hệ thống có một bot CSKH; sau này có thể chọn theo task. */
export async function getDefaultBot() {
  const bot = await db.query.bots.findFirst({ orderBy: asc(schema.bots.createdAt) });
  if (!bot) throw new Error("Chưa có bot nào. Hãy chạy `npm run db:seed`.");
  return bot;
}
