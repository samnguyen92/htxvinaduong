import { ServicesView, servicesMetadata } from "../../_views/services";

export const revalidate = 3600;

export const metadata = servicesMetadata("en");

export default function Page() {
  return <ServicesView lang="en" />;
}
