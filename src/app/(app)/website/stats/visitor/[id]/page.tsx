import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { recentSessions } from "@/lib/site-analytics";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { SessionList } from "../../session-list";

export const metadata = { title: "Lịch sử truy cập của khách" };

/** Mọi lần vào website của một khách (cùng trình duyệt). */
export default async function VisitorPage(props: PageProps<"/website/stats/visitor/[id]">) {
  await requireUser();
  const { id } = await props.params;
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) notFound();
  const sessions = await recentSessions(100, id);
  if (!sessions.length) notFound();
  const views = sessions.reduce((n, s) => n + s.paths.length, 0);
  return (
    <>
      <Link href="/website/stats" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Thống kê website
      </Link>
      <PageHeader
        title="Lịch sử truy cập của khách"
        description={`${sessions.length} lần vào · ${views} lượt xem trang. Tính theo trình duyệt: cùng người dùng máy khác hoặc xoá dữ liệu trình duyệt sẽ là khách khác.`}
      />
      <Card>
        <CardContent>
          <SessionList sessions={sessions} linkVisitor={false} />
        </CardContent>
      </Card>
    </>
  );
}
