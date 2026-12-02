"use client";

import { useTransition } from "react";
import { KeyRound, MoreHorizontal, ShieldCheck, ShieldOff, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { resetPassword, updateUser, type ActionResult } from "./actions";

type Row = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  active: boolean;
  lastLoginAt: string | null;
};

const dtf = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

export function UsersTable({ users, currentUserId }: { users: Row[]; currentUserId: string }) {
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<ActionResult>, success?: string) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? success ?? "Đã cập nhật");
      else toast.error(res.error);
    });
  }

  function onResetPassword(u: Row) {
    const pw = window.prompt(`Mật khẩu mới cho ${u.email} (tối thiểu 8 ký tự):`);
    if (pw) run(() => resetPassword(u.id, pw));
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Người dùng</TableHead>
            <TableHead>Vai trò</TableHead>
            <TableHead className="hidden sm:table-cell">Trạng thái</TableHead>
            <TableHead className="hidden md:table-cell">Đăng nhập gần nhất</TableHead>
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id} className={u.active ? "" : "opacity-60"}>
              <TableCell className="pl-4">
                <p className="font-medium">
                  {u.name}
                  {u.id === currentUserId && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">(bạn)</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </TableCell>
              <TableCell>
                <Badge variant={u.role === "admin" ? "default" : "secondary"}>
                  {u.role === "admin" ? "Quản trị viên" : "Nhân viên"}
                </Badge>
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                {u.active ? (
                  <span className="text-sm text-emerald-700">Đang hoạt động</span>
                ) : (
                  <span className="text-sm text-muted-foreground">Đã khoá</span>
                )}
              </TableCell>
              <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                {u.lastLoginAt ? dtf.format(new Date(u.lastLoginAt)) : "Chưa đăng nhập"}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<Button variant="ghost" size="icon" disabled={pending} aria-label="Thao tác" />}
                  >
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    {u.role === "staff" ? (
                      <DropdownMenuItem onClick={() => run(() => updateUser(u.id, { role: "admin" }))}>
                        <ShieldCheck /> Cấp quyền quản trị
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem onClick={() => run(() => updateUser(u.id, { role: "staff" }))}>
                        <ShieldOff /> Chuyển thành nhân viên
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => onResetPassword(u)}>
                      <KeyRound /> Đặt lại mật khẩu
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {u.active ? (
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => run(() => updateUser(u.id, { active: false }), "Đã khoá tài khoản")}
                      >
                        <UserX /> Khoá tài khoản
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        onClick={() => run(() => updateUser(u.id, { active: true }), "Đã mở khoá tài khoản")}
                      >
                        <UserCheck /> Mở khoá tài khoản
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
