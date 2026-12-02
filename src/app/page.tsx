import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Phone, MapPin } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

/** Trang chủ công khai: cần cho Zalo/Facebook xác thực tên miền và hiển thị chính sách. */
export function generateMetadata(): Metadata {
  const zalo = process.env.ZALO_SITE_VERIFICATION?.trim();
  return {
    title: { absolute: "HTX Vận tải Vinaduong" },
    other: zalo ? { "zalo-platform-site-verification": zalo } : undefined,
  };
}

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col items-center justify-center gap-6 px-6 text-center">
      <Image src="/brand/logo-256.png" alt="Vinaduong" width={96} height={96} priority />
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">HTX Vận tải Vinaduong</h1>
        <p className="text-muted-foreground">
          Cho thuê xe tự lái, nhận xe vào hợp tác xã và cung cấp xe cho doanh nghiệp.
        </p>
      </div>
      <div className="space-y-1.5 text-sm">
        <p className="flex items-center justify-center gap-2">
          <MapPin className="size-4 text-primary" /> 212B/32 Nguyễn Trãi, Quận 1, TP.HCM
        </p>
        <p className="flex items-center justify-center gap-2">
          <Phone className="size-4 text-primary" /> Hotline: <a href="tel:0901195816" className="font-medium">090.119.5816</a>
        </p>
      </div>
      <div className="flex gap-4 text-sm text-muted-foreground">
        <Link href="/privacy" className="hover:underline">Chính sách bảo mật</Link>
        <Link href="/login" className="hover:underline">Đăng nhập nội bộ</Link>
      </div>
    </main>
  );
}
