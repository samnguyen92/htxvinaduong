"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { UserRole } from "@/db/schema";
import { usePathname } from "next/navigation";
import { SidebarNav, type InboxCounts } from "./sidebar-nav";
import { useInboxAlerts } from "./use-inbox-alerts";
import { UserMenu } from "./user-menu";

type ShellUser = { name: string; email: string; role: UserRole; roleLabel: string };

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-3 px-5">
      <span className="grid size-10 place-items-center overflow-hidden rounded-lg bg-white">
        <Image src="/brand/logo-144.webp" alt="" width={36} height={33} />
      </span>
      <span className="leading-tight">
        <span className="block text-[11px] font-medium tracking-wide text-sidebar-foreground/55">
          HTX VẬN TẢI
        </span>
        <span className="block font-heading text-base font-bold tracking-wide text-white">
          VINADUONG
        </span>
      </span>
    </Link>
  );
}

function SidebarBody({
  user,
  counts,
  onNavigate,
}: {
  user: ShellUser;
  counts: InboxCounts | null;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-sidebar py-5">
      <Brand />
      <div className="mt-7 flex-1 overflow-y-auto">
        <SidebarNav role={user.role} counts={counts} onNavigate={onNavigate} />
      </div>
      <div className="border-t border-sidebar-border px-3 pt-3">
        <UserMenu name={user.name} email={user.email} roleLabel={user.roleLabel} />
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const counts = useInboxAlerts(usePathname());

  return (
    <div className="min-h-svh bg-muted/40">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <SidebarBody user={user} counts={counts} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-sidebar px-4 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          onClick={() => setOpen(true)}
          aria-label="Mở menu"
        >
          <Menu className="size-5" />
        </Button>
        <span className="font-heading font-bold tracking-wide text-white">VINADUONG</span>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-none p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Menu điều hướng</SheetTitle>
          <SidebarBody user={user} counts={counts} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
