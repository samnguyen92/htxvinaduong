import { getCurrentUser } from "@/lib/auth";
import { inboxCounts } from "@/lib/inbox";

export async function GET() {
  if (!(await getCurrentUser())) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await inboxCounts());
}
