import { SiteShell } from "../_components/site-shell";
import { siteLayoutMetadata } from "../_components/layout-metadata";

export const metadata = siteLayoutMetadata("vi");

/** Website tiếng Việt (mặc định), ở đường dẫn gốc. */
export default function ViSiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell lang="vi">{children}</SiteShell>;
}
