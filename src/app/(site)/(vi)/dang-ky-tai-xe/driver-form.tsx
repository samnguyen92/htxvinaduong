"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, ChevronDown, Loader2, Send } from "lucide-react";
import { cn } from "cn";
import { CAR_OPTIONS, EXPERIENCE_OPTIONS, LICENSE_OPTIONS, type CarOption } from "@/lib/site/driver-page-shared";
import { pagePath } from "@/lib/site/i18n";
import { submitDriverSignup } from "../../driver-actions";

const field =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-[15px] outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20";

function Select({ name, options, placeholder, required }: { name: string; options: readonly string[]; placeholder: string; required?: boolean }) {
  return (
    <span className="relative block">
      <select name={name} required={required} defaultValue="" className={cn(field, "appearance-none pr-10")}>
        <option value="" disabled={required}>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}

const optional = <span className="font-normal text-muted-foreground">(không bắt buộc)</span>;

export function DriverSignupForm({ apps, deposit, hotlineDisplay }: { apps: string[]; deposit: string | null; hotlineDisplay: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [car, setCar] = useState<CarOption | "">("");
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 px-2 py-8 text-center">
        <CheckCircle2 className="size-12 text-primary" aria-hidden />
        <p className="text-lg font-semibold">Đã nhận thông tin đăng ký!</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nhân viên HTX Vinaduong sẽ gọi lại để tư vấn và hẹn ngày nộp hồ sơ. Cần gấp, vui lòng gọi {hotlineDisplay}.
        </p>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const input: Record<string, string | string[]> = {};
        for (const [k, v] of fd.entries()) {
          if (k === "apps") input.apps = [...((input.apps as string[]) ?? []), String(v)];
          else input[k] = String(v);
        }
        input.startedAt = String(startedAt.current);
        setError(null);
        start(async () => {
          try {
            const res = await submitDriverSignup(input);
            if (res.ok) setSent(true);
            else setError(res.error);
          } catch {
            setError(`Chưa gửi được, vui lòng thử lại hoặc gọi ${hotlineDisplay}.`);
          }
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Họ và tên</span>
          <input name="name" required autoComplete="name" maxLength={80} className={field} placeholder="Nguyễn Văn A" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Số điện thoại</span>
          <input name="phone" required type="tel" inputMode="tel" autoComplete="tel" maxLength={20} className={field} placeholder="09xx xxx xxx" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Năm sinh {optional}</span>
          <input name="birthYear" inputMode="numeric" maxLength={4} className={field} placeholder="1990" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Nơi ở (quận / huyện) {optional}</span>
          <input name="area" maxLength={80} className={field} placeholder="Bình Thạnh, TP.HCM" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Bằng lái</span>
          <Select name="license" options={LICENSE_OPTIONS} placeholder="Chọn hạng bằng lái" required />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Kinh nghiệm lái xe {optional}</span>
          <Select name="experience" options={EXPERIENCE_OPTIONS} placeholder="Chọn" />
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium">Bạn đã có xe chưa?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.entries(CAR_OPTIONS) as [CarOption, (typeof CAR_OPTIONS)[CarOption]][]).map(([k, o]) => (
            <label
              key={k}
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors hover:bg-muted/60",
                car === k && "border-primary bg-primary/5",
              )}
            >
              <input type="radio" name="car" value={k} checked={car === k} onChange={() => setCar(k)} className="mt-0.5 accent-primary" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      {car === "own" && (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Loại xe, đời xe {optional}</span>
          <input name="carInfo" maxLength={120} className={field} placeholder="Ví dụ: Toyota Vios 2021, 5 chỗ" />
        </label>
      )}

      {apps.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Muốn chạy app nào? {optional}</legend>
          <div className="flex flex-wrap gap-2">
            {apps.map((a) => (
              <label key={a} className="flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm has-checked:border-primary has-checked:bg-primary/5">
                <input type="checkbox" name="apps" value={a} className="accent-primary" />
                {a}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Lời nhắn {optional}</span>
        <textarea name="message" rows={3} maxLength={1000} className={cn(field, "resize-y")} placeholder="Thời gian có thể đến văn phòng, câu hỏi thêm…" />
      </label>

      <label className="flex items-start gap-2.5 rounded-xl bg-muted/60 px-3.5 py-3 text-sm">
        <input type="checkbox" name="agree" className="mt-0.5 accent-primary" />
        <span>
          Tôi đã đọc{" "}
          <a href="#ho-so" className="font-medium text-primary underline-offset-2 hover:underline">
            yêu cầu hồ sơ
          </a>
          {deposit && (
            <>
              {" "}
              và khoản đặt cọc <b>{deposit}</b> cho hợp tác xã
            </>
          )}
          .
        </span>
      </label>

      {/* Ô bẫy chống spam, người dùng không nhìn thấy. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {pending ? "Đang gửi…" : "Gửi đăng ký"}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        Thông tin chỉ dùng để HTX liên hệ tư vấn. Xem{" "}
        <a href={pagePath("vi", "privacy")} className="underline underline-offset-2">
          chính sách bảo mật
        </a>
        .
      </p>
    </form>
  );
}
