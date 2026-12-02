import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getConversationDetail } from "@/lib/inbox";

export async function GET(request: Request, ctx: RouteContext<"/api/inbox/[id]">) {
  if (!(await getCurrentUser())) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "not_found" }, { status: 404 });
  const detail = await getConversationDetail(id);
  if (!detail) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json(detail);
}
