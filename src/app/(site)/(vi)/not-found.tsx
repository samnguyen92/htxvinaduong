import type { Metadata } from "next";
import { SiteNotFoundView } from "../_views/not-found";
import { t } from "../_components/dict";
import { siteText } from "@/lib/site/content";

export const metadata: Metadata = { title: { absolute: `${t("vi").notFoundTitle} · ${siteText("vi").name}` } };

export default function NotFound() {
  return <SiteNotFoundView lang="vi" />;
}
