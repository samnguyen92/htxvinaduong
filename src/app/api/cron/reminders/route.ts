import { cronAuthorized } from "@/lib/cron-auth";
import { sendHandoffReminders } from "@/lib/push";

export const dynamic = "force-dynamic";

/**
 * Nhắc nhân viên khi khách đã được chuyển quá 5 phút mà chưa ai trả lời.
 * Cần gọi mỗi 5 phút: Vercel gói Hobby chỉ cho cron chạy mỗi ngày một lần, nên dùng
 * cron-job.org (miễn phí) hoặc cron của Hostinger gọi /api/cron/reminders?key=<CRON_SECRET>.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) return new Response("Unauthorized", { status: 401 });
  const reminded = await sendHandoffReminders();
  return Response.json({ ok: true, reminded });
}
