import { requireUser } from "@/lib/auth";
import { DriverFilter, driverSignupCounts, listDriverSignups } from "@/lib/driver-signups";
import { loadDriverPage } from "@/lib/site/driver-page";
import { DRIVER_PAGE_PATH, formatVndAmount } from "@/lib/site/driver-page-shared";
import { PageHeader } from "@/components/page-header";
import { DriverSignups } from "./driver-signups";

export const metadata = { title: "Tài xế đăng ký" };

export default async function Page(props: PageProps<"/leads/drivers">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const filter = DriverFilter.parse({ status: sp.status ?? "all", q: typeof sp.q === "string" ? sp.q : "" });
  const [rows, counts, page] = await Promise.all([listDriverSignups(filter), driverSignupCounts(), loadDriverPage()]);
  return (
    <>
      <PageHeader
        title="Tài xế đăng ký"
        description={
          <>
            Tài xế gửi form ở trang{" "}
            <a href={DRIVER_PAGE_PATH} target="_blank" rel="noopener" className="font-medium text-foreground underline underline-offset-2">
              Đăng ký tài xế
            </a>{" "}
            trên website. Theo dõi hồ sơ, tiền cọc và tạo tài khoản thành viên khi nhận tài xế vào HTX.
          </>
        }
      />
      <DriverSignups
        rows={rows}
        filter={filter}
        counts={counts}
        isAdmin={user.role === "admin"}
        depositLabel={page.deposit > 0 ? formatVndAmount(page.deposit) : null}
      />
    </>
  );
}
