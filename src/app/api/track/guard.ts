/** Kiểm tra chung cho API bộ đếm: cùng tên miền, thân nhỏ, không phải nhân viên đang đăng nhập. */
export async function readTrackBody(request: Request): Promise<unknown | null> {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin) {
    try {
      if (new URL(origin).host !== host) return null;
    } catch {
      return null;
    }
  }
  // Nhân viên xem website khi đang đăng nhập quản trị: không tính.
  if (/(^|;\s*)vd_session=/.test(request.headers.get("cookie") ?? "")) return null;
  const text = await request.text();
  if (text.length > 2048) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const noContent = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
