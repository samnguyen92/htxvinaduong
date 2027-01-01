import { z } from "zod";
import { recordPageView } from "@/lib/site-analytics";
import { noContent, readTrackBody } from "./guard";

export const dynamic = "force-dynamic";

const Body = z.object({
  v: z.string().max(40),
  s: z.string().max(40),
  n: z.boolean().optional(),
  u: z.string().max(1000),
  r: z.string().max(1000).optional(),
});

/** Một lượt xem trang trên website (gửi từ site-tracker.tsx). */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await readTrackBody(request));
  if (!parsed.success) return noContent();
  const b = parsed.data;
  try {
    const id = await recordPageView({ visitorId: b.v, sessionId: b.s, isNew: b.n ?? false, url: b.u, referrer: b.r ?? "" }, request.headers);
    return id ? Response.json({ id }, { headers: { "Cache-Control": "no-store" } }) : noContent();
  } catch (e) {
    console.error("track", e);
    return noContent();
  }
}
