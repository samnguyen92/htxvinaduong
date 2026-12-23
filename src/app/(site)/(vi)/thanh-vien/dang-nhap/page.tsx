import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionMember } from "@/lib/members";
import { getSiteInfo } from "@/lib/site/info";
import { AuthCard } from "../_parts/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập thành viên", robots: { index: false } };

export default async function Page() {
  const me = await getSessionMember();
  if (me) redirect(me.status === "active" ? "/thanh-vien" : "/thanh-vien/cho-duyet");
  const info = await getSiteInfo("vi");
  return (
    <AuthCard title="Đăng nhập thành viên" text="Xem link giới thiệu, khách đã giới thiệu và hoa hồng của bạn.">
      <LoginForm hotline={info.hotlineDisplay} />
    </AuthCard>
  );
}
