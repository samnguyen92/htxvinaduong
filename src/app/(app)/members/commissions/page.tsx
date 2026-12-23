import { requireAdmin } from "@/lib/auth";
import { CommissionFilter, commissionTotals, listCommissions } from "@/lib/members-admin";
import { PageHeader } from "@/components/page-header";
import { CommissionsTable } from "./commissions-table";

export const metadata = { title: "Hoa hồng giới thiệu" };

export default async function Page(props: PageProps<"/members/commissions">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const filter = CommissionFilter.parse({ status: sp.status ?? "pending", q: typeof sp.q === "string" ? sp.q : "" });
  const [rows, totals] = await Promise.all([listCommissions(filter), commissionTotals()]);
  return (
    <>
      <PageHeader
        title="Hoa hồng giới thiệu"
        description="Tự tạo khi khách có người giới thiệu được chuyển sang Thành công và có giá trị đơn (mục Khách tiềm năng). Duyệt khi đơn đã hoàn tất, chi trả theo đợt rồi đánh dấu Đã chi trả."
      />
      <CommissionsTable rows={rows} filter={filter} totals={totals} />
    </>
  );
}
