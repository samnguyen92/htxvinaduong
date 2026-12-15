import { SiteShell } from "../_components/site-shell";
import { siteLayoutMetadata } from "../_components/layout-metadata";

// Menu, dịch vụ và thông tin liên hệ đọc từ CSDL: làm mới mỗi giờ, sửa trong trang quản trị sẽ làm mới ngay.
export const revalidate = 3600;

export const metadata = siteLayoutMetadata("en");

/** Website tiếng Anh, dưới /en. */
export default function EnSiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell lang="en">{children}</SiteShell>;
}
