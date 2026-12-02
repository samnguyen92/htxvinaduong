import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { appUrl, readConfig, setStatus, updateConfig } from "@/lib/channels/store";
import type { ZaloConfig } from "@/lib/channels/types";
import * as zalo from "@/lib/channels/zalo";

/** Zalo chuyển hướng về đây sau khi quản trị viên cấp quyền cho ứng dụng. */
export async function GET(request: Request) {
  const back = (msg: string, ok = false) =>
    NextResponse.redirect(`${appUrl()}/settings/channels?${ok ? "ok" : "error"}=${encodeURIComponent(msg)}`);

  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return back("Bạn cần đăng nhập bằng tài khoản quản trị");

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const channelId = url.searchParams.get("state");
  if (!code || !channelId) return back("Zalo không trả về mã cấp quyền");

  const channel = await db.query.channels.findFirst({ where: eq(schema.channels.id, channelId) });
  if (!channel || channel.type !== "zalo") return back("Không tìm thấy kênh Zalo");
  const cfg = readConfig(channel) as ZaloConfig;
  if (!cfg.pendingCodeVerifier) return back("Phiên kết nối đã hết hạn, hãy bấm Kết nối với Zalo lại");

  try {
    const t = await zalo.exchangeCode(cfg, code, cfg.pendingCodeVerifier);
    const oa = await zalo.getOaInfo(t.accessToken).catch(() => null);
    await updateConfig<"zalo">(channel.id, {
      accessToken: t.accessToken,
      refreshToken: t.refreshToken,
      accessTokenExpiresAt: t.accessTokenExpiresAt,
      pendingCodeVerifier: undefined,
      oaId: oa?.oa_id ?? url.searchParams.get("oa_id") ?? cfg.oaId,
      oaName: oa?.name ?? cfg.oaName,
    });
    await setStatus(channel.id, "connected");
    return back(`Đã kết nối Zalo OA${oa?.name ? ` "${oa.name}"` : ""}`, true);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Lỗi không xác định";
    await setStatus(channel.id, "error", msg);
    return back(msg);
  }
}
