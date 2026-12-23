import { requireAdmin } from "@/lib/auth";
import { ContractFilter, catalogOptions, contractCounts, listContracts, memberOptions } from "@/lib/member-services";
import { PageHeader } from "@/components/page-header";
import { ContractsTable } from "./contracts-table";

export const metadata = { title: "Hợp đồng thành viên" };

export default async function Page(props: PageProps<"/members/contracts">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const filter = ContractFilter.parse({ status: sp.status ?? "all", q: typeof sp.q === "string" ? sp.q : "" });
  const [rows, counts, members, catalog] = await Promise.all([listContracts(filter), contractCounts(), memberOptions(), catalogOptions()]);
  return (
    <>
      <PageHeader
        title="Hợp đồng & dịch vụ"
        description="Hợp đồng thuê xe, phù hiệu, bảo hiểm, đơn mua hàng… của thành viên. Thành viên xem được hợp đồng và lịch thanh toán ở mục Dịch vụ của tôi (không thấy ghi chú nội bộ)."
      />
      <ContractsTable rows={rows} filter={filter} counts={counts} members={members} catalog={catalog} />
    </>
  );
}
