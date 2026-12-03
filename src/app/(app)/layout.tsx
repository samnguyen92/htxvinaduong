import { AppShell } from "@/components/app-shell/app-shell";
import type { Metadata } from "next";
import { ROLE_LABELS, requireUser } from "@/lib/auth";

// Trang nội bộ: không cho công cụ tìm kiếm lập chỉ mục.
export const metadata: Metadata = { robots: { index: false, follow: false } };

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
