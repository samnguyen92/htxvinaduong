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
  // Bỏ qua: website công khai (trang chủ "/", giới thiệu, dịch vụ, tin tức, liên hệ, chính sách bảo mật),
  // ảnh website /media/*, API (webhook, widget), khung chat nhúng /w/*, script widget.js, file tĩnh và ảnh.
  matcher: [
    "/((?!api/|w/|widget\\.js|privacy|gioi-thieu|dich-vu|tin-tuc|lien-he|sitemap\\.xml|robots\\.txt|media/|_next/static|_next/image|favicon\\.ico|brand/).+)",
  ],
};
