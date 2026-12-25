import Link from "next/link";
import { LogOut } from "lucide-react";
import type { Member } from "@/db/schema";
import { MEMBER_TYPE_LABELS } from "@/lib/members-shared";
import { Container } from "../../../_components/parts";
import { logoutMember } from "../actions";

export function MemberHeader({ me, active }: { me: Member; active: "home" | "services" | "partner" | "account" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      className={`rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap ${on ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
    >
      {label}
    </Link>
  );
  return (
    <section className="border-b bg-muted/50">
      <Container className="flex flex-wrap items-end justify-between gap-4 py-8">
        <div>
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">
            {MEMBER_TYPE_LABELS[me.type]} · Mã {me.refCode}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Xin chào, {me.name}</h1>
        </div>
        <nav className="flex flex-wrap items-center gap-1.5">
          {tab("/thanh-vien", "Tổng quan", active === "home")}
          {tab("/thanh-vien/dich-vu", "Dịch vụ của tôi", active === "services")}
          {me.type === "partner" && tab("/thanh-vien/doi-tac", "Đối tác của tôi", active === "partner")}
          {tab("/thanh-vien/tai-khoan", "Tài khoản", active === "account")}
          <form action={logoutMember}>
            <button className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm whitespace-nowrap text-muted-foreground hover:bg-muted">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </form>
        </nav>
      </Container>
    </section>
  );
}
