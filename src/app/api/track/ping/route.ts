import { z } from "zod";
import { pingPageView } from "@/lib/site-analytics";
import { noContent, readTrackBody } from "../guard";

export const dynamic = "force-dynamic";

const Body = z.object({ id: z.string().max(40), v: z.string().max(40) });

/** Trang vẫn đang mở (gửi mỗi 30 giây và khi rời trang). */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await readTrackBody(request));
  if (parsed.success) {
    try {
      await pingPageView(parsed.data.id, parsed.data.v);
    } catch (e) {
      console.error("track ping", e);
    }
  }
  return noContent();
}
