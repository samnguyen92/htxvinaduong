import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServiceView, serviceMetadata } from "../../../_views/services";
import { getServiceBySlug, getServices } from "@/lib/site/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return getServices("en").map((s) => ({ slug: s.slug }));
}

export async function generateMetadata(props: PageProps<"/en/services/[slug]">): Promise<Metadata> {
  const service = getServiceBySlug("en", (await props.params).slug);
  return service ? serviceMetadata("en", service) : {};
}

export default async function ServicePage(props: PageProps<"/en/services/[slug]">) {
  const service = getServiceBySlug("en", (await props.params).slug);
  if (!service) notFound();
  return <ServiceView lang="en" service={service} />;
}
