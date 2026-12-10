import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Đăng nhập",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Vinaduong", statusBarStyle: "default" },
  icons: { apple: "/brand/icon-192.png" },
};

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-black p-10 text-white lg:flex">
        <div className="absolute inset-y-0 right-0 w-1/3 bg-primary [clip-path:polygon(40%_0,100%_0,100%_100%,0_100%)]" />
        <p className="relative text-sm font-medium tracking-wide text-white/70">
          HỢP TÁC XÃ VẬN TẢI VINADUONG
        </p>
        <div className="relative max-w-md">
          <h1 className="font-heading text-4xl font-bold leading-tight">
            Trợ lý chăm sóc khách hàng
          </h1>
          <p className="mt-4 text-white/70">
            Một nơi quản lý hội thoại Zalo, Messenger, Telegram và website. Dạy bot trả lời
            đúng về thuê xe, gia nhập HTX và hợp đồng doanh nghiệp.
          </p>
        </div>
        <p className="relative text-xs text-white/50">
          212B/32 Nguyễn Trãi, P. Nguyễn Cư Trinh, Q.1, TP.HCM
        </p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <Image
              src="/brand/logo-144.webp"
              alt="HTX Vận tải Vinaduong"
              width={96}
              height={89}
              priority
            />
            <h2 className="mt-4 font-heading text-2xl font-semibold">Đăng nhập</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Dành cho quản trị viên và nhân viên HTX
            </p>
          </div>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
