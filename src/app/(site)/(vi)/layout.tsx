import { SiteShell } from "../_components/site-shell";
import { siteLayoutMetadata } from "../_components/layout-metadata";

// Menu, dịch vụ và thông tin liên hệ đọc từ CSDL: làm mới mỗi giờ, sửa trong trang quản trị sẽ làm mới ngay.
export const revalidate = 3600;

export const metadata = siteLayoutMetadata("vi");

/** Website tiếng Việt (mặc định), ở đường dẫn gốc. */
export default function ViSiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell lang="vi">{children}</SiteShell>;
}
