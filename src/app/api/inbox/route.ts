import { getCurrentUser } from "@/lib/auth";
import { InboxFilter, listConversations } from "@/lib/inbox";

/** Danh sách hội thoại cho Hộp thư (trang gọi định kỳ để cập nhật). */
export async function GET(request: Request) {
  if (!(await getCurrentUser())) return Response.json({ error: "unauthorized" }, { status: 401 });
  const sp = new URL(request.url).searchParams;
  const filter = InboxFilter.parse(Object.fromEntries(sp));
  return Response.json({ items: await listConversations(filter) });
}
