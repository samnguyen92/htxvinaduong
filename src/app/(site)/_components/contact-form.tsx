"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, ChevronDown, Loader2, Send } from "lucide-react";
import { cn } from "cn";
import { submitContact } from "../actions";

type Need = "driver_rent" | "owner_join" | "company_rent" | "other";

const NEEDS: { value: Need; label: string }[] = [
  { value: "driver_rent", label: "Tôi là tài xế, muốn thuê xe" },
  { value: "owner_join", label: "Tôi có xe, muốn gia nhập HTX" },
  { value: "company_rent", label: "Doanh nghiệp cần thuê xe" },
  { value: "other", label: "Nhu cầu khác" },
];

const field =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-[15px] outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20";

/**
 * Form đăng ký tư vấn: gửi xong tạo khách tiềm năng, nhân viên gọi lại.
 * `service` (slug) và `need` dùng khi đặt form trong trang dịch vụ.
 */
export function ContactForm({
  service,
  need,
  compact = false,
  hotlineDisplay,
}: {
  service?: string;
  need?: Need;
  compact?: boolean;
  hotlineDisplay: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-2xl bg-muted/60 px-5 py-8 text-center">
        <CheckCircle2 className="size-10 text-primary" aria-hidden />
        <p className="text-lg font-semibold">Đã gửi thông tin!</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Nhân viên Vinaduong sẽ gọi lại cho bạn sớm. Cần gấp, vui lòng gọi {hotlineDisplay}.
        </p>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const input = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
        input.startedAt = String(startedAt.current);
        setError(null);
        start(async () => {
          try {
            const res = await submitContact(input);
            if (res.ok) setSent(true);
            else setError(res.error);
          } catch {
            setError(`Chưa gửi được. Vui lòng thử lại hoặc gọi ${hotlineDisplay}.`);
          }
        });
      }}
    >
      <div className={cn("grid gap-3.5", !compact && "sm:grid-cols-2")}>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Họ tên</span>
          <input name="name" required autoComplete="name" maxLength={80} className={field} placeholder="Nguyễn Văn A" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Số điện thoại</span>
          <input
            name="phone"
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            className={field}
            placeholder="09xx xxx xxx"
          />
        </label>
      </div>
      {need ? (
        <input type="hidden" name="need" value={need} />
      ) : (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Bạn cần</span>
          <span className="relative block">
            <select name="need" defaultValue="driver_rent" className={cn(field, "appearance-none pr-10")}>
              {NEEDS.map((n) => (
                <option key={n.value} value={n.value}>
                  {n.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          </span>
        </label>
      )}
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">
          Lời nhắn <span className="font-normal text-muted-foreground">(không bắt buộc)</span>
        </span>
        <textarea
          name="message"
          rows={compact ? 2 : 4}
          maxLength={1000}
          className={cn(field, "resize-y")}
          placeholder="Loại xe, thời gian, số lượng... để chúng tôi tư vấn nhanh hơn"
        />
      </label>
      {service && <input type="hidden" name="service" value={service} />}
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
        {pending ? "Đang gửi..." : "Gửi thông tin, nhận tư vấn"}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        Thông tin chỉ dùng để liên hệ tư vấn. Xem{" "}
        <a href="/privacy" className="underline underline-offset-2">
          chính sách bảo mật
        </a>
        .
      </p>
    </form>
  );
}
