"use client";

import { useActionState, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createUser, type ActionResult } from "./actions";

export function CreateUserDialog() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult | undefined, FormData>(
    async (prev, formData) => {
      const res = await createUser(prev, formData);
      if (res.ok) {
        toast.success(res.message ?? "Đã tạo tài khoản");
        setOpen(false);
      }
      return res;
    },
    undefined,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus />
        Thêm người dùng
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Thêm người dùng</DialogTitle>
          <DialogDescription>
            Gửi email và mật khẩu cho người dùng để họ đăng nhập. Họ nên đổi mật khẩu sau lần đầu.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="name">Họ tên</Label>
            <Input id="name" name="name" required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="new-email">Email</Label>
            <Input id="new-email" name="email" type="email" required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="new-password">Mật khẩu</Label>
            <Input id="new-password" name="password" type="text" minLength={8} required autoComplete="off" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="role">Vai trò</Label>
            <NativeSelect id="role" name="role" defaultValue="staff">
              <option value="staff">Nhân viên: xem, trả lời khách, dạy bot</option>
              <option value="admin">Quản trị viên: toàn quyền</option>
            </NativeSelect>
          </div>
          {state && !state.ok && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Tạo tài khoản
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
