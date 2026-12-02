import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { CreateUserDialog } from "./create-user-dialog";
import { UsersTable } from "./users-table";

export const metadata = { title: "Người dùng" };

export default async function UsersPage() {
  const me = await requireAdmin();
  const users = await db.query.users.findMany({
    orderBy: asc(schema.users.createdAt),
    columns: { id: true, name: true, email: true, role: true, active: true, lastLoginAt: true },
  });

  return (
    <>
      <PageHeader
        title="Người dùng"
        description="Quản trị viên có toàn quyền. Nhân viên được xem, trả lời khách và dạy bot."
        actions={<CreateUserDialog />}
      />
      <UsersTable
        currentUserId={me.id}
        users={users.map((u) => ({ ...u, lastLoginAt: u.lastLoginAt?.toISOString() ?? null }))}
      />
    </>
  );
}
