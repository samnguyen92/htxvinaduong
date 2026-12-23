import { requireAdmin } from "@/lib/auth";
import { MemberFilter, listMembers, memberStatusCounts } from "@/lib/members-admin";
import { PageHeader } from "@/components/page-header";
import { MembersTable } from "./members-table";

export const metadata = { title: "Thành viên" };

export default async function Page(props: PageProps<"/members">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const filter = MemberFilter.parse({ status: sp.status, type: sp.type, q: typeof sp.q === "string" ? sp.q : "" });
  const [rows, counts] = await Promise.all([listMembers(filter), memberStatusCounts()]);
  return (
    <>
      <PageHeader
        title="Thành viên"
        description={
          <>
            Tài xế, xã viên, cộng tác viên và đối tác tự đăng ký ở{" "}
            <a href="/thanh-vien/dang-ky" target="_blank" className="font-medium text-foreground underline underline-offset-2">
              /thanh-vien/dang-ky
            </a>
            . Duyệt xong, thành viên đăng nhập để lấy link giới thiệu và xem hoa hồng.
          </>
        }
      />
      <MembersTable rows={rows} filter={filter} counts={counts} />
    </>
  );
}
