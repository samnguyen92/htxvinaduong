import { AppShell } from "@/components/app-shell/app-shell";
import type { Metadata } from "next";
import { ROLE_LABELS, requireUser } from "@/lib/auth";

// Trang nội bộ: không cho công cụ tìm kiếm lập chỉ mục.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  // Cho phép "Thêm vào Màn hình chính" để nhận thông báo đẩy trên iPhone.
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Vinaduong", statusBarStyle: "default" },
  icons: { apple: "/brand/icon-192.png" },
};

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
        roleLabel: ROLE_LABELS[user.role],
      }}
    >
      {children}
    </AppShell>
  );
}
