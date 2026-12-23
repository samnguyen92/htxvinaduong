import { cn } from "cn";

/** Ô nhập và nút dùng chung cho khu vực thành viên (cùng kiểu với form đăng ký tư vấn). */
export const fieldClass =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-[15px] outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20";

export const primaryButton =
  "flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (state?.error)
    return (
      <p role="alert" className="text-sm font-medium text-destructive">
        {state.error}
      </p>
    );
  if (state?.ok)
    return (
      <p role="status" className="text-sm font-medium text-emerald-700">
        {state.ok}
      </p>
    );
  return null;
}

export function AuthCard({ title, text, children }: { title: string; text?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-muted/40 py-12 sm:py-16">
      <div className="mx-auto w-full max-w-md px-4">
        <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {text && <div className="mt-1.5 mb-6 text-sm leading-relaxed text-muted-foreground">{text}</div>}
          {children}
        </div>
      </div>
    </section>
  );
}
