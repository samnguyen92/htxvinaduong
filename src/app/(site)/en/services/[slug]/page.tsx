import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ServiceView, serviceMetadata } from "../../../_views/services";
import { getServiceBySlug } from "@/lib/site/catalog";

// Dịch vụ lưu trong CSDL: trang được tạo khi có người xem lần đầu rồi lưu cache;
// sửa dịch vụ trong Website → Dịch vụ sẽ làm mới ngay (revalidatePath).
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

const load = cache((slug: string) => getServiceBySlug("en", slug));

export async function generateMetadata(props: PageProps<"/en/services/[slug]">): Promise<Metadata> {
  const service = await load((await props.params).slug);
  return service ? serviceMetadata("en", service) : {};
}

export default async function ServicePage(props: PageProps<"/en/services/[slug]">) {
  const service = await load((await props.params).slug);
  if (!service) notFound();
  return <ServiceView lang="en" service={service} />;
}
