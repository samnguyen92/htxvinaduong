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
  ],
};
