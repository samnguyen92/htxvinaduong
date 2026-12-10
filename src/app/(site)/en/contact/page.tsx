import { ContactView, contactMetadata } from "../../_views/contact";

export const metadata = contactMetadata("en");

export default function Page() {
  return <ContactView lang="en" />;
}
