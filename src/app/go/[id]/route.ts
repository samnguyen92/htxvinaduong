import { NextResponse } from "next/server";
import { findLiveOffer, recordClick } from "@/lib/partners";
import { PARTNERS_PATH, partnerTargetUrl, safeHttpUrl } from "@/lib/partners-shared";

/** Khách bấm "Lấy ưu đãi": ghi lượt bấm rồi chuyển sang trang đối tác (kèm mã thành viên nếu ưu đãi có tham số). */
export async function GET(request: Request, ctx: RouteContext<"/go/[id]">) {
  const { id } = await ctx.params;
  const offer = await findLiveOffer(id);
  const target = offer ? safeHttpUrl(offer.url) : null;
  if (!offer || !target) return NextResponse.redirect(new URL(PARTNERS_PATH, request.url), 302);
  let code: string | null = null;
  try {
    code = await recordClick(offer, request);
  } catch (e) {
    // Ghi lượt bấm lỗi không chặn khách sang trang đối tác.
    console.error("[go] Không ghi được lượt bấm:", e);
  }
  const res = NextResponse.redirect(partnerTargetUrl(target, offer.refParam, code), 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
