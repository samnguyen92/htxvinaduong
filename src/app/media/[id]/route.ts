import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Trả ảnh website lưu trong CSDL. Mỗi ảnh có id ngẫu nhiên và không bao giờ bị sửa,
 * nên cho trình duyệt và CDN cache lâu dài.
 */
export async function GET(_req: Request, ctx: RouteContext<"/media/[id]">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [row] = await db
    .select({ data: schema.media.data, mimeType: schema.media.mimeType })
    .from(schema.media)
    .where(eq(schema.media.id, id))
    .limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mimeType,
      "Content-Length": String(row.data.length),
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
