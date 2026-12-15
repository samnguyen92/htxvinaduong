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

/**
 * Đường dẫn một trang. Với dịch vụ, `slug` là đường dẫn theo đúng ngôn ngữ `lang`
 * (dịch vụ lưu cả hai trong CSDL); với bài viết là đường dẫn tiếng Việt.
 */
export function pagePath(lang: Lang, page: PageKey, slug?: string): string {
  if (page === "service") return `${BASE[lang].services}/${slug ?? ""}`;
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

/** hreflang cho trang một dịch vụ; dịch vụ chưa có bản tiếng Anh thì chỉ khai báo tiếng Việt. */
export function serviceAlternates(lang: Lang, slugs: { vi: string; en: string | null }) {
  const vi = pagePath("vi", "service", slugs.vi);
  const en = slugs.en ? pagePath("en", "service", slugs.en) : null;
  return {
    canonical: lang === "en" && en ? en : vi,
    languages: en ? { vi, en, "x-default": vi } : { vi, "x-default": vi },
  };
}

/**
 * Trang tương ứng ở ngôn ngữ kia, dùng cho nút đổi ngôn ngữ.
 * `services`: cặp đường dẫn vi / en của các dịch vụ (lấy từ CSDL, truyền từ máy chủ xuống).
 */
export function switchLangPath(pathname: string, services: { vi: string; en: string | null }[] = []): string {
  const from = langFromPath(pathname);
  const to: Lang = from === "vi" ? "en" : "vi";
  const path = pathname.replace(/\/+$/, "") || "/";
  for (const page of ["about", "news", "contact", "privacy"] as const) {
    if (path === BASE[from][page]) return BASE[to][page];
  }
  if (path === BASE[from].services) return BASE[to].services;
  if (path.startsWith(`${BASE[from].services}/`)) {
    const slug = path.slice(BASE[from].services.length + 1);
    const pair = services.find((p) => p[from] === slug);
    const target = pair?.[to];
    return target ? pagePath(to, "service", target) : BASE[to].services;
  }
  if (path.startsWith(`${BASE.vi.news}/`)) return BASE[to].news;
  return BASE[to].home;
}

export const LOCALE: Record<Lang, string> = { vi: "vi_VN", en: "en_US" };
