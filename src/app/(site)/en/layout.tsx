import { SiteShell } from "../_components/site-shell";
import { siteLayoutMetadata } from "../_components/layout-metadata";

export const metadata = siteLayoutMetadata("en");

/** Website tiếng Anh, dưới /en. */
export default function EnSiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell lang="en">{children}</SiteShell>;
}
