import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionMember, readRefCookie } from "@/lib/members";
import { AuthCard } from "../_parts/ui";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Đăng ký thành viên", robots: { index: false } };

export default async function Page() {
  if (await getSessionMember()) redirect("/thanh-vien");
  return (
    <AuthCard
      title="Đăng ký thành viên"
      text="Dành cho tài xế, xã viên, cộng tác viên và đối tác của HTX Vinaduong. Sau khi đăng ký, quản trị viên sẽ duyệt tài khoản; được duyệt bạn có link giới thiệu riêng và theo dõi hoa hồng tại đây."
    >
      <RegisterForm invite={(await readRefCookie()) ?? ""} />
    </AuthCard>
  );
}
