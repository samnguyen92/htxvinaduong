import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/channels/store";

/** Cho Google đọc website công khai; chặn trang quản trị, API và khung chat nhúng. */
export default function robots(): MetadataRoute.Robots {
  const base = appUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/w/", "/login", "/dashboard", "/inbox", "/leads", "/train", "/settings", "/website", "/members", "/thanh-vien", "/go/"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
