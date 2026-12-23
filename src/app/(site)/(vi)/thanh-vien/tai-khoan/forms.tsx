"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { changePassword, updateProfile } from "../actions";
import { Field, FormMessage, fieldClass, primaryButton } from "../_parts/ui";

type Profile = {
  name: string;
  email: string | null;
  idNumber: string | null;
  bankName: string | null;
  bankAccount: string | null;
  bankHolder: string | null;
};

export function ProfileForm({ me }: { me: Profile }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Họ tên">
        <input name="name" required defaultValue={me.name} maxLength={80} className={fieldClass} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" defaultValue={me.email ?? ""} maxLength={120} className={fieldClass} />
      </Field>
      <Field label="Số CCCD / mã số thuế cá nhân" hint="Dùng để khấu trừ thuế khi chi trả hoa hồng." className="sm:col-span-2">
        <input name="idNumber" inputMode="numeric" defaultValue={me.idNumber ?? ""} maxLength={20} className={fieldClass} />
      </Field>
      <Field label="Ngân hàng">
        <input name="bankName" defaultValue={me.bankName ?? ""} maxLength={80} className={fieldClass} placeholder="Vietcombank" />
      </Field>
      <Field label="Số tài khoản">
        <input name="bankAccount" inputMode="numeric" defaultValue={me.bankAccount ?? ""} maxLength={30} className={fieldClass} />
      </Field>
      <Field label="Chủ tài khoản" hint="Ghi đúng như trên thẻ, không dấu." className="sm:col-span-2">
        <input name="bankHolder" defaultValue={me.bankHolder ?? ""} maxLength={80} className={`${fieldClass} uppercase`} placeholder="NGUYEN VAN A" />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        <FormMessage state={state} />
        <button type="submit" disabled={pending} className={`${primaryButton} sm:w-48`}>
          {pending && <Loader2 className="size-4 animate-spin" />} Lưu thông tin
        </button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-3">
      <Field label="Mật khẩu hiện tại">
        <input name="current" type="password" required autoComplete="current-password" className={fieldClass} />
      </Field>
      <Field label="Mật khẩu mới">
        <input name="next" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={fieldClass} />
      </Field>
      <Field label="Nhập lại mật khẩu mới">
        <input name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={fieldClass} />
      </Field>
      <div className="space-y-3 sm:col-span-3">
        <FormMessage state={state} />
        <button type="submit" disabled={pending} className={`${primaryButton} sm:w-48`}>
          {pending && <Loader2 className="size-4 animate-spin" />} Đổi mật khẩu
        </button>
      </div>
    </form>
  );
}
