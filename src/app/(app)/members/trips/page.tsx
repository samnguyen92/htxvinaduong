import { requireAdmin } from "@/lib/auth";
import { TripFilter, getTripSettings, listTrips, memberOptions, tripCounts } from "@/lib/member-services";
import { PageHeader } from "@/components/page-header";
import { TripsTable } from "./trips-table";

export const metadata = { title: "Chuyến đi giao tài xế" };

export default async function Page(props: PageProps<"/members/trips">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const filter = TripFilter.parse({
    status: sp.status ?? "upcoming",
    month: typeof sp.month === "string" ? sp.month : undefined,
    q: typeof sp.q === "string" ? sp.q : "",
  });
  const [rows, counts, members, settings] = await Promise.all([listTrips(filter), tripCounts(), memberOptions(), getTripSettings()]);
  return (
    <>
      <PageHeader
        title="Chuyến đi"
        description="Chuyến chở khách HTX giới thiệu cho tài xế thành viên. Tài xế nhận / từ chối / hoàn thành ở mục Dịch vụ của tôi; số điện thoại khách chỉ hiện cho tài xế sau khi nhận chuyến."
      />
      <TripsTable rows={rows} filter={filter} counts={counts} members={members} defaultFeeRate={settings.defaultFeeRate} />
    </>
  );
}
