"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/db/schema";
import { NAV_GROUPS } from "./nav-items";

export type InboxCounts = { waiting: number; unread: number };

export function SidebarNav({
  role,
  counts,
  onNavigate,
}: {
  role: UserRole;
  counts: InboxCounts | null;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-5 px-3">
      {NAV_GROUPS.map((group, i) => {
        const items = group.items.filter((it) => !it.adminOnly || role === "admin");
        if (items.length === 0) return null;
        return (
          <div key={group.label ?? i} className="flex flex-col gap-0.5">
            {group.label && (
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
                {group.label}
              </p>
            )}
            {items.map((item) => {
              const hit = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
              // Mục cha (vd. /members) không sáng khi đang ở mục con cùng nhóm (vd. /members/commissions).
              const active =
                hit(item.href) && !items.some((o) => o.href !== item.href && o.href.startsWith(`${item.href}/`) && hit(o.href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                  )}
                >
                  {active && (
                    <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-sidebar-primary" />
                  )}
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-sidebar-primary" : "text-sidebar-foreground/50",
                    )}
                  />
                  {item.label}
                  {item.href === "/inbox" && counts && (counts.waiting > 0 || counts.unread > 0) && (
                    <span
                      title={`${counts.waiting} hội thoại cần nhân viên · ${counts.unread} hội thoại có tin chưa đọc`}
                      className={cn(
                        "ml-auto grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold",
                        counts.waiting > 0 ? "bg-sidebar-primary text-white" : "bg-sidebar-accent text-sidebar-foreground",
                      )}
                    >
                      {counts.waiting > 0 ? counts.waiting : counts.unread}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
