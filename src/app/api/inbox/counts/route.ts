import { after } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { inboxCounts } from "@/lib/inbox";
import { sendHandoffReminders } from "@/lib/push";

export async function GET() {
  if (!(await getCurrentUser())) return Response.json({ error: "unauthorized" }, { status: 401 });
  // Trang quản trị gọi endpoint này mỗi 10 giây: tiện kiểm tra luôn hội thoại cần nhắc lại,
  // để việc nhắc vẫn chạy khi chưa đặt cron 5 phút (ví dụ Vercel gói Hobby).
  after(async () => {
    try {
      await sendHandoffReminders();
    } catch (e) {
      console.error("[push] Lỗi khi nhắc lại:", e);
    }
  });
  return Response.json(await inboxCounts());
}
