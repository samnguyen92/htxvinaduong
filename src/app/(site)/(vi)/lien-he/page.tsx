import { ContactView, contactMetadata } from "../../_views/contact";

export const metadata = contactMetadata("vi");

export default function Page() {
  return <ContactView lang="vi" />;
}
