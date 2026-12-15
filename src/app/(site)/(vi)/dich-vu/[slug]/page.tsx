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

const load = cache((slug: string) => getServiceBySlug("vi", slug));

export async function generateMetadata(props: PageProps<"/dich-vu/[slug]">): Promise<Metadata> {
  const service = await load((await props.params).slug);
  return service ? serviceMetadata("vi", service) : {};
}

export default async function ServicePage(props: PageProps<"/dich-vu/[slug]">) {
  const service = await load((await props.params).slug);
  if (!service) notFound();
  return <ServiceView lang="vi" service={service} />;
}
