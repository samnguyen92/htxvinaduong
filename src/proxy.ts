import { NextResponse, type NextRequest } from "next/server";
import { REF_CODE_RE, REF_COOKIE, REF_COOKIE_DAYS } from "@/lib/members-shared";

const SESSION_COOKIE = "vd_session";

/** Trang quản trị cần đăng nhập nhân viên. */
const ADMIN_PREFIXES = ["/dashboard", "/inbox", "/leads", "/train", "/settings", "/website", "/members"];

/**
 * Kiểm tra lạc quan: chỉ xem có cookie phiên hay không để chuyển hướng sớm.
 * Việc xác thực thật nằm ở requireUser() trong layout/action.
 */
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Link giới thiệu `?ref=MÃ` trên website: nhớ người giới thiệu 30 ngày (lần bấm sau cùng được tính).
  if (!ADMIN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const res = NextResponse.next();
    const ref = searchParams.get("ref")?.trim().toUpperCase();
    if (ref && REF_CODE_RE.test(ref)) {
      // Không đặt httpOnly: widget.js đọc mã này để chuyển vào khung chat (iframe có thể khác tên miền).
      // Mã giới thiệu không phải thông tin bí mật.
      res.cookies.set(REF_COOKIE, ref, {
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: REF_COOKIE_DAYS * 24 * 60 * 60,
      });
    }
    return res;
  }

  const hasSession = request.cookies.has(SESSION_COOKIE);

  // Trang /login tự kiểm tra phiên hợp lệ (tránh vòng lặp khi cookie đã hết hạn).
  if (pathname === "/login") return NextResponse.next();
  if (!hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Chỉ áp dụng cho trang quản trị. Website công khai, API, khung chat nhúng, ảnh, file tĩnh
  // và đường dẫn không tồn tại (báo 404) không đi qua đây.
  // Bảo vệ thật nằm ở requireUser() trong layout (app) và từng Server Action / API.
  matcher: [
    "/dashboard/:path*",
    "/inbox/:path*",
    "/leads/:path*",
    "/train/:path*",
    "/settings/:path*",
    "/website/:path*",
    "/members/:path*",
    // Trang website có `?ref=` (link giới thiệu của thành viên).
    { source: "/((?!api|_next|w/|widget|favicon|.*\\..*).*)", has: [{ type: "query", key: "ref" }] },
  ],
};
