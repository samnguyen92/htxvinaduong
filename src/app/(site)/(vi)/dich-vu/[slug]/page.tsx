import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServiceView, serviceMetadata } from "../../../_views/services";
import { getServiceBySlug, getServices } from "@/lib/site/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return getServices("vi").map((s) => ({ slug: s.slug }));
}

export async function generateMetadata(props: PageProps<"/dich-vu/[slug]">): Promise<Metadata> {
  const service = getServiceBySlug("vi", (await props.params).slug);
  return service ? serviceMetadata("vi", service) : {};
}

export default async function ServicePage(props: PageProps<"/dich-vu/[slug]">) {
  const service = getServiceBySlug("vi", (await props.params).slug);
  if (!service) notFound();
  return <ServiceView lang="vi" service={service} />;
}
