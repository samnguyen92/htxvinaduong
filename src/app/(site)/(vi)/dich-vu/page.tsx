import { ServicesView, servicesMetadata } from "../../_views/services";

export const revalidate = 3600;

export const metadata = servicesMetadata("vi");

export default function Page() {
  return <ServicesView lang="vi" />;
}
