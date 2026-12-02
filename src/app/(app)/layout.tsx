import { AppShell } from "@/components/app-shell/app-shell";
import { ROLE_LABELS, requireUser } from "@/lib/auth";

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
