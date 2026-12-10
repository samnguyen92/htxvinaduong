import type { Lang } from "@/lib/lang";

/**
 * Website hai ngôn ngữ: tiếng Việt ở đường dẫn gốc (mặc định), tiếng Anh dưới /en.
 * File này dùng được cả ở trình duyệt (nút đổi ngôn ngữ) lẫn máy chủ.
 */

export type PageKey = "home" | "about" | "services" | "service" | "news" | "post" | "contact" | "privacy";

const BASE: Record<Lang, Record<Exclude<PageKey, "service" | "post">, string>> = {
  vi: { home: "/", about: "/gioi-thieu", services: "/dich-vu", news: "/tin-tuc", contact: "/lien-he", privacy: "/privacy" },
  en: { home: "/en", about: "/en/about", services: "/en/services", news: "/en/news", contact: "/en/contact", privacy: "/en/privacy" },
};

/** Đường dẫn dịch vụ theo từng ngôn ngữ, khoá là đường dẫn tiếng Việt. */
export const SERVICE_SLUGS: Record<string, Record<Lang, string>> = {
  "thue-xe-cho-tai-xe": { vi: "thue-xe-cho-tai-xe", en: "car-rental-for-drivers" },
  "gia-nhap-hop-tac-xa": { vi: "gia-nhap-hop-tac-xa", en: "join-the-cooperative" },
  "cho-doanh-nghiep-thue-xe": { vi: "cho-doanh-nghiep-thue-xe", en: "car-rental-for-businesses" },
};

/** Đường dẫn một trang. `slug` là đường dẫn tiếng Việt của dịch vụ / bài viết. */
export function pagePath(lang: Lang, page: PageKey, slug?: string): string {
  if (page === "service") return `${BASE[lang].services}/${slug ? (SERVICE_SLUGS[slug]?.[lang] ?? slug) : ""}`;
  // Tin tức chỉ viết bằng tiếng Việt: bản tiếng Anh dẫn về danh sách tin.
  if (page === "post") return lang === "vi" && slug ? `/tin-tuc/${slug}` : BASE[lang].news;
  return BASE[lang][page];
}

/** Thẻ hreflang cho metadata của một trang. */
export function alternates(lang: Lang, page: PageKey, slug?: string) {
  return {
    canonical: pagePath(lang, page, slug),
    languages: {
      vi: pagePath("vi", page, slug),
      en: pagePath("en", page, slug),
      "x-default": pagePath("vi", page, slug),
    },
  };
}

export function langFromPath(pathname: string): Lang {
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : "vi";
}

/** Trang tương ứng ở ngôn ngữ kia, dùng cho nút đổi ngôn ngữ. */
export function switchLangPath(pathname: string): string {
  const from = langFromPath(pathname);
  const to: Lang = from === "vi" ? "en" : "vi";
  const path = pathname.replace(/\/+$/, "") || "/";
  for (const page of ["about", "news", "contact", "privacy"] as const) {
    if (path === BASE[from][page]) return BASE[to][page];
  }
  if (path === BASE[from].services) return BASE[to].services;
  if (path.startsWith(`${BASE[from].services}/`)) {
    const slug = path.slice(BASE[from].services.length + 1);
    const vi = Object.keys(SERVICE_SLUGS).find((k) => SERVICE_SLUGS[k]![from] === slug);
    return vi ? pagePath(to, "service", vi) : BASE[to].services;
  }
  if (path.startsWith(`${BASE.vi.news}/`)) return BASE[to].news;
  return BASE[to].home;
}

export const LOCALE: Record<Lang, string> = { vi: "vi_VN", en: "en_US" };
