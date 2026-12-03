import Script from "next/script";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * Mã khung chat của kênh "Chat trên website" (bot mặc định), hoặc null nếu chưa bật kênh.
 * Lưu kênh trong Cài đặt → Kênh kết nối sẽ làm mới website (revalidatePath).
 */
export async function getWebWidgetKey(): Promise<string | null> {
  try {
    const [row] = await db
      .select({ key: schema.channels.webhookKey })
      .from(schema.channels)
      .innerJoin(schema.bots, eq(schema.channels.botId, schema.bots.id))
      .where(and(eq(schema.channels.type, "web"), eq(schema.channels.enabled, true)))
      .orderBy(asc(schema.bots.createdAt))
      .limit(1);
    return row?.key ?? null;
  } catch (err) {
    console.error("[site] Không đọc được kênh chat website:", err);
    return null;
  }
}

/** Nhúng chính widget mà khách hàng khác dùng, để hội thoại vào Hộp thư như mọi kênh. */
export function SiteChatWidget({ widgetKey }: { widgetKey: string }) {
  return <Script src="/widget.js" data-key={widgetKey} data-mobile-bottom="6" strategy="lazyOnload" />;
}
