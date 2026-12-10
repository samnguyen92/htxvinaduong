import { AboutView, aboutMetadata } from "../../_views/about";

export const metadata = aboutMetadata("en");

export default function Page() {
  return <AboutView lang="en" />;
}
