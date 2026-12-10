import Link from "next/link";
import { t } from "../_components/dict";
import type { Lang } from "@/lib/lang";
import { pagePath } from "@/lib/site/i18n";

/** Bài viết / dịch vụ không tồn tại: hiện trong khung website (có menu, chân trang). */
export function SiteNotFoundView({ lang }: { lang: Lang }) {
  const d = t(lang);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center sm:py-28">
      <p className="text-6xl font-bold tracking-tight text-primary">404</p>
      <h1 className="mt-4 text-2xl font-bold">{d.notFoundTitle}</h1>
      <p className="mt-2 text-muted-foreground">{d.notFoundText}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href={pagePath(lang, "home")}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {d.backHome}
        </Link>
        <Link
          href={pagePath(lang, "services")}
          className="rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
        >
          {d.seeServices}
        </Link>
      </div>
    </div>
  );
}
