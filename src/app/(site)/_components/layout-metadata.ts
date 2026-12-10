import type { Metadata } from "next";
import type { Lang } from "@/lib/lang";
import { appUrl } from "@/lib/channels/store";
import { siteText } from "@/lib/site/content";
import { LOCALE } from "@/lib/site/i18n";

/** Metadata chung của website theo ngôn ngữ. */
export function siteLayoutMetadata(lang: Lang): Metadata {
  const s = siteText(lang);
  return {
    // Ảnh chia sẻ (og:image) cần địa chỉ tuyệt đối theo tên miền thật.
    metadataBase: new URL(appUrl()),
    title: { default: s.name, template: `%s · ${s.name}` },
    description: s.description,
    openGraph: {
      siteName: s.name,
      locale: LOCALE[lang],
      alternateLocale: LOCALE[lang === "vi" ? "en" : "vi"],
      type: "website",
      images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: s.name }],
    },
  };
}
