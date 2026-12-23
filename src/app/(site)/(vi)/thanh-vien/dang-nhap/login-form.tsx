"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { loginMember } from "../actions";
import { Field, FormMessage, fieldClass, primaryButton } from "../_parts/ui";

export function LoginForm({ hotline }: { hotline: string }) {
  const [state, action, pending] = useActionState(loginMember, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Số điện thoại">
        <input name="phone" required type="tel" inputMode="tel" autoComplete="tel" maxLength={20} className={fieldClass} autoFocus />
      </Field>
      <Field label="Mật khẩu" hint={`Quên mật khẩu: gọi ${hotline} để được đặt lại.`}>
        <input name="password" required type="password" autoComplete="current-password" maxLength={72} className={fieldClass} />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending && <Loader2 className="size-4 animate-spin" />} Đăng nhập
      </button>
      <p className="text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link href="/thanh-vien/dang-ky" className="font-medium text-primary">
          Đăng ký thành viên
        </Link>
      </p>
    </form>
  );
}
