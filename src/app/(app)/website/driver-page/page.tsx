import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { readStoredDriverPage } from "@/lib/site/driver-page";
import { DRIVER_PAGE_PATH } from "@/lib/site/driver-page-shared";
import { PageHeader } from "@/components/page-header";
import { DriverPageEditor } from "./editor";

export const metadata = { title: "Trang đăng ký tài xế" };

export default async function Page() {
  await requireAdmin();
  const page = await readStoredDriverPage();
  return (
    <>
      <PageHeader
        title="Trang đăng ký tài xế"
        description={
          <>
            Trang{" "}
            <a href={DRIVER_PAGE_PATH} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2">
              {DRIVER_PAGE_PATH} <ExternalLink className="size-3" />
            </a>{" "}
            trên website. Tài xế gửi form ở trang này sẽ vào mục Khách tiềm năng.
          </>
        }
      />
      <DriverPageEditor initial={page} />
    </>
  );
}
