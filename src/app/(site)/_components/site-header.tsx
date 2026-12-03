"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, Phone } from "lucide-react";
import { cn } from "cn";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { navItems } from "@/lib/site/content";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader({ hotlineDisplay, telHref }: { hotlineDisplay: string; telHref: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-backdrop-filter:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/brand/logo-256.png" alt="" width={40} height={40} priority />
          <span className="leading-tight">
            <span className="block text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Hợp tác xã vận tải
            </span>
            <span className="block text-base font-bold tracking-tight">VINADUONG</span>
          </span>
        </Link>

        <nav aria-label="Menu chính" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                isActive(pathname, item.href) && "text-primary hover:text-primary",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={telHref}
            className="hidden items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:flex"
          >
            <Phone className="size-4" /> {hotlineDisplay}
          </a>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              aria-label="Mở menu"
              className="inline-flex size-10 items-center justify-center rounded-md hover:bg-muted md:hidden"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="w-72 p-6">
              <SheetTitle className="text-base">Menu</SheetTitle>
              <nav aria-label="Menu" className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "rounded-md px-3 py-2.5 text-[15px] font-medium hover:bg-muted",
                      isActive(pathname, item.href) && "bg-muted text-primary",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <a
                href={telHref}
                className="mt-2 flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                <Phone className="size-4" /> Gọi {hotlineDisplay}
              </a>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
