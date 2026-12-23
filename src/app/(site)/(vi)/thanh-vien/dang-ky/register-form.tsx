"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { MEMBER_TYPES, MEMBER_TYPE_LABELS } from "@/lib/members-shared";
import { registerMember } from "../actions";
import { Field, FormMessage, fieldClass, primaryButton } from "../_parts/ui";

const TYPE_HINTS = {
  driver: "Tài xế đang thuê xe hoặc chạy cùng HTX",
  cooperative: "Chủ xe đã gia nhập hợp tác xã",
  collaborator: "Giới thiệu khách để nhận hoa hồng",
  partner: "Doanh nghiệp, cửa hàng cung cấp sản phẩm / dịch vụ",
} as const;

export function RegisterForm({ invite }: { invite: string }) {
  const [state, action, pending] = useActionState(registerMember, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Họ tên">
        <input name="name" required autoComplete="name" maxLength={80} className={fieldClass} placeholder="Nguyễn Văn A" />
      </Field>
      <Field label="Số điện thoại" hint="Dùng để đăng nhập.">
        <input name="phone" required type="tel" inputMode="tel" autoComplete="tel" maxLength={20} className={fieldClass} placeholder="09xx xxx xxx" />
      </Field>
      <Field label="Mật khẩu" hint="Ít nhất 8 ký tự.">
        <input name="password" required type="password" autoComplete="new-password" minLength={8} maxLength={72} className={fieldClass} />
      </Field>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium">Bạn là</legend>
        {MEMBER_TYPES.map((t) => (
          <label key={t} className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 has-checked:border-primary has-checked:bg-primary/5">
            <input type="radio" name="type" value={t} required className="mt-1 accent-primary" />
            <span>
              <span className="block text-sm font-medium">{MEMBER_TYPE_LABELS[t]}</span>
              <span className="block text-xs text-muted-foreground">{TYPE_HINTS[t]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Field label="Email (không bắt buộc)">
        <input name="email" type="email" autoComplete="email" maxLength={120} className={fieldClass} />
      </Field>
      <Field label="Mã người giới thiệu (nếu có)">
        <input name="invite" defaultValue={invite} maxLength={10} className={`${fieldClass} uppercase`} placeholder="VD: AB2CD3" />
      </Field>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="agree" required className="mt-0.5 size-4 accent-primary" />
        <span className="text-muted-foreground">
          Tôi đồng ý{" "}
          <Link href="/thanh-vien/dieu-khoan" target="_blank" className="font-medium text-foreground underline underline-offset-2">
            điều khoản chương trình thành viên
          </Link>{" "}
          và cho phép HTX Vinaduong dùng thông tin để liên hệ, chi trả hoa hồng.
        </span>
      </label>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending && <Loader2 className="size-4 animate-spin" />} Đăng ký thành viên
      </button>
      <p className="text-center text-sm text-muted-foreground">
        Đã có tài khoản?{" "}
        <Link href="/thanh-vien/dang-nhap" className="font-medium text-primary">
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
