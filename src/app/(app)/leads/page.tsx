import { count } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { LeadFilter, listLeads } from "@/lib/leads";
import { LEAD_STATUS_LABELS, type LeadStatus } from "@/lib/labels";
import { PageHeader } from "@/components/page-header";
import { LeadsTable } from "./leads-table";

export const metadata = { title: "Khách tiềm năng" };

export default async function Page(props: PageProps<"/leads">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const filter = LeadFilter.parse({
    type: sp.type,
    source: sp.source,
    status: sp.status,
    q: typeof sp.q === "string" ? sp.q : "",
  });
  const [rows, byStatus] = await Promise.all([
    listLeads(filter),
    db.select({ status: schema.leads.status, n: count() }).from(schema.leads).groupBy(schema.leads.status),
  ]);
  const totals = Object.fromEntries(
    (Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((s) => [s, byStatus.find((b) => b.status === s)?.n ?? 0]),
  ) as Record<LeadStatus, number>;

  return (
    <>
      <PageHeader
        title="Khách tiềm năng"
        description="Bot tự tạo phiếu khi khách chat nêu nhu cầu hoặc để lại số điện thoại; khách gửi form đăng ký trên website cũng vào đây (lọc Nguồn: Form trên website)."
      />
      <LeadsTable rows={rows} filter={filter} totals={totals} isAdmin={user.role === "admin"} />
    </>
  );
}
