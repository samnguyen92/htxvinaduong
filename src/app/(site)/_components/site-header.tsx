"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, Globe, Menu, Phone, UserRound } from "lucide-react";
import { cn } from "cn";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Lang } from "@/lib/lang";
import type { ServiceSlugPair } from "@/lib/site/catalog-shared";
import type { MenuItem } from "@/lib/site/menu";
import { pagePath, switchLangPath } from "@/lib/site/i18n";
import { t } from "./dict";

function isActive(pathname: string, href: string) {
  const path = href.split("?")[0]!;
  return path === "/" || path === "/en" ? pathname === path : pathname === path || pathname.startsWith(`${path}/`);
}

/** Nút đổi sang ngôn ngữ kia, giữ đúng trang đang xem. */
function LangSwitch({
  lang,
  pathname,
  services,
  short = false,
  className,
  onClick,
}: {
  lang: Lang;
  pathname: string;
  services: ServiceSlugPair[];
  /** Chỉ hiện mã ngôn ngữ (EN / VI) khi đầu trang chật. */
  short?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const d = t(lang);
  return (
    <Link
      href={switchLangPath(pathname, services)}
      hrefLang={lang === "vi" ? "en" : "vi"}
      lang={lang === "vi" ? "en" : "vi"}
      aria-label={d.switchLangLabel}
      onClick={onClick}
      className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-muted", className)}
    >
      <Globe className="size-4" />
      {short ? (
        <>
          <span className="xl:hidden">{lang === "vi" ? "EN" : "VI"}</span>
          <span className="hidden xl:inline">{d.switchLang}</span>
        </>
      ) : (
        d.switchLang
      )}
    </Link>
  );
}

/** Mục menu có menu con: mở khi rê chuột hoặc khi Tab vào (focus-within), không cần JavaScript. */
function DesktopNavItem({ item, pathname }: { item: MenuItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  const linkClass = cn(
    "inline-flex items-center gap-1 rounded-md px-2.5 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
    active && "text-primary hover:text-primary",
  );
  if (!item.children?.length) {
    return (
      <Link href={item.href} className={linkClass} aria-current={active ? "page" : undefined}>
        {item.label}
      </Link>
    );
  }
  return (
    <div className="group relative">
      <Link href={item.href} className={linkClass} aria-current={active ? "page" : undefined} aria-haspopup="true">
        {item.label}
        <ChevronDown className="size-3.5 transition-transform group-focus-within:rotate-180 group-hover:rotate-180" aria-hidden />
      </Link>
      <div className="invisible absolute top-full left-0 z-50 pt-1 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <ul className="min-w-60 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg">
          {item.children.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                className="block rounded-lg px-3 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SiteHeader({
  lang,
  hotlineDisplay,
  telHref,
  menu,
  services,
}: {
  lang: Lang;
  hotlineDisplay: string;
  telHref: string;
  menu: MenuItem[];
  services: ServiceSlugPair[];
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const d = t(lang);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={pagePath(lang, "home")} className="flex shrink-0 items-center gap-2.5">
          <Image src="/brand/logo-144.webp" alt="" width={40} height={40} priority />
          <span className="leading-tight">
            <span className="block text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {d.brandEyebrow}
            </span>
            <span className="block text-base font-bold tracking-tight">VINADUONG</span>
          </span>
        </Link>

        <nav aria-label={d.mainMenu} className="hidden items-center xl:flex">
          {menu.map((item) => (
            <DesktopNavItem key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LangSwitch lang={lang} pathname={pathname} services={services} short className="hidden xl:inline-flex" />
          {lang === "vi" && (
            <Link
              href="/thanh-vien"
              aria-label="Thành viên"
              title="Khu vực thành viên"
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:bg-muted md:flex",
                pathname.startsWith("/thanh-vien") && "border-primary text-primary",
              )}
            >
              <UserRound className="size-4" /> <span className="xl:hidden 2xl:inline">Thành viên</span>
            </Link>
          )}
          <a
            href={telHref}
            className="hidden items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-opacity hover:opacity-90 sm:flex"
          >
            <Phone className="size-4" /> {hotlineDisplay}
          </a>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              aria-label={d.openMenu}
              className="inline-flex size-10 items-center justify-center rounded-md hover:bg-muted xl:hidden"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="w-80 overflow-y-auto p-6">
              <SheetTitle className="text-base">{d.menu}</SheetTitle>
              <nav aria-label={d.menu} className="flex flex-col gap-1">
                {menu.map((item) => (
                  <div key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "block rounded-md px-3 py-2.5 text-[15px] font-medium hover:bg-muted",
                        isActive(pathname, item.href) && "bg-muted text-primary",
                      )}
                    >
                      {item.label}
                    </Link>
                    {item.children && item.children.length > 0 && (
                      <ul className="mb-1 ml-3 border-l pl-2">
                        {item.children.map((c) => (
                          <li key={c.href}>
                            <Link
                              href={c.href}
                              onClick={() => setOpen(false)}
                              className="block rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              {c.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </nav>
              <a
                href={telHref}
                className="mt-2 flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                <Phone className="size-4" /> {d.call} {hotlineDisplay}
              </a>
              {lang === "vi" && (
                <Link
                  href="/thanh-vien"
                  onClick={() => setOpen(false)}
                  className="mt-2 flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold"
                >
                  <UserRound className="size-4" /> Khu vực thành viên
                </Link>
              )}
              <LangSwitch
                lang={lang}
                pathname={pathname}
                services={services}
                onClick={() => setOpen(false)}
                className="mt-2 justify-center py-2.5"
              />
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
