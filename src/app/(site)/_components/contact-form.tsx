"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, ChevronDown, Loader2, Send } from "lucide-react";
import { cn } from "cn";
import type { Lang } from "@/lib/lang";
import type { ContactFormView, FormPlacement, NeedIntent } from "@/lib/site/contact-form-shared";
import { pagePath } from "@/lib/site/i18n";
import { submitContact } from "../actions";
import { t } from "./dict";

const field =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-[15px] outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20";

/**
 * Form đăng ký tư vấn: gửi xong tạo khách tiềm năng, nhân viên gọi lại.
 * `service` (slug) và `need` dùng khi đặt form trong trang dịch vụ; `product` (slug) trong trang sản phẩm.
 * Chữ, lựa chọn "Bạn cần" và các ô hỏi thêm lấy từ `config` (admin sửa ở Website → Form đăng ký).
 */
export function ContactForm({
  lang,
  config,
  placement,
  service,
  product,
  need,
  compact = false,
  hotlineDisplay,
}: {
  lang: Lang;
  config: ContactFormView;
  placement: FormPlacement;
  service?: string;
  product?: string;
  need?: NeedIntent;
  compact?: boolean;
  hotlineDisplay: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const startedAt = useRef(0);
  const f = t(lang).form;
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-2xl bg-muted/60 px-5 py-8 text-center">
        <CheckCircle2 className="size-10 text-primary" aria-hidden />
        <p className="text-lg font-semibold">{config.sentTitle}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{config.sentText.replaceAll("{hotline}", hotlineDisplay)}</p>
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
        input.lang = lang;
        input.placement = placement;
        setError(null);
        start(async () => {
          try {
            const res = await submitContact(input);
            if (res.ok) setSent(true);
            else setError(res.error);
          } catch {
            setError(f.failed(hotlineDisplay));
          }
        });
      }}
    >
      <div className={cn("grid gap-3.5", !compact && "sm:grid-cols-2")}>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{f.name}</span>
          <input name="name" required autoComplete="name" maxLength={80} className={field} placeholder={f.namePlaceholder} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{f.phone}</span>
          <input
            name="phone"
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            className={field}
            placeholder={f.phonePlaceholder}
          />
        </label>
      </div>
      {need ? (
        <input type="hidden" name="need" value={need} />
      ) : (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{f.need}</span>
          <span className="relative block">
            <select name="need" defaultValue={config.needs[0]?.id} className={cn(field, "appearance-none pr-10")}>
              {config.needs.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          </span>
        </label>
      )}
      {config.fields.map((x) => (
        <label key={x.id} className="block space-y-1.5">
          <span className="text-sm font-medium">
            {x.label} {!x.required && <span className="font-normal text-muted-foreground">{f.optional}</span>}
          </span>
          {x.kind === "select" ? (
            <span className="relative block">
              <select name={`x_${x.id}`} required={x.required} defaultValue="" className={cn(field, "appearance-none pr-10")}>
                <option value="" disabled={x.required}>
                  {x.placeholder || f.choose}
                </option>
                {x.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            </span>
          ) : (
            <input name={`x_${x.id}`} required={x.required} maxLength={300} className={field} placeholder={x.placeholder} />
          )}
        </label>
      ))}
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">
          {config.messageLabel} <span className="font-normal text-muted-foreground">{f.optional}</span>
        </span>
        <textarea
          name="message"
          rows={compact ? 2 : 4}
          maxLength={1000}
          className={cn(field, "resize-y")}
          placeholder={config.messagePlaceholder}
        />
      </label>
      {service && <input type="hidden" name="service" value={service} />}
      {product && <input type="hidden" name="product" value={product} />}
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
        {pending ? f.sending : config.submit}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        {f.privacyNote[0]}
        <a href={pagePath(lang, "privacy")} className="underline underline-offset-2">
          {f.privacyNote[1]}
        </a>
        {f.privacyNote[2]}
      </p>
    </form>
  );
}
