import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "vd_session";

/**
 * Kiểm tra lạc quan: chỉ xem có cookie phiên hay không để chuyển hướng sớm.
 * Việc xác thực thật nằm ở requireUser() trong layout/action.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const { pathname } = request.nextUrl;

  // Trang /login tự kiểm tra phiên hợp lệ (tránh vòng lặp khi cookie đã hết hạn).
  if (pathname === "/login") return NextResponse.next();
  if (!hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Bỏ qua: trang chủ "/" (công khai, dùng cho xác thực domain), API (webhook, widget),
  // khung chat nhúng /w/*, script widget.js, chính sách bảo mật, file tĩnh và ảnh.
  matcher: ["/((?!api/|w/|widget\\.js|privacy|_next/static|_next/image|favicon\\.ico|brand/).+)"],
};
