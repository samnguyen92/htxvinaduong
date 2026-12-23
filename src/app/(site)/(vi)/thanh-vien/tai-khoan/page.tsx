import type { Metadata } from "next";
import { requireActiveMember } from "@/lib/members";
import { Container } from "../../../_components/parts";
import { MemberHeader } from "../_parts/member-nav";
import { PasswordForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Tài khoản thành viên", robots: { index: false } };

export default async function Page() {
  const me = await requireActiveMember();
  return (
    <>
      <MemberHeader me={me} active="account" />
      <Container className="grid max-w-3xl gap-6 py-8 sm:py-10">
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-bold">Thông tin nhận hoa hồng</h2>
          <p className="mt-1 mb-5 text-sm text-muted-foreground">
            Số điện thoại đăng nhập: <b className="text-foreground">{me.phone}</b> (muốn đổi, liên hệ HTX).
          </p>
          <ProfileForm
            me={{
              name: me.name,
              email: me.email,
              idNumber: me.idNumber,
              bankName: me.bankName,
              bankAccount: me.bankAccount,
              bankHolder: me.bankHolder,
            }}
          />
        </section>
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="mb-5 text-lg font-bold">Đổi mật khẩu</h2>
          <PasswordForm />
        </section>
      </Container>
    </>
  );
}
