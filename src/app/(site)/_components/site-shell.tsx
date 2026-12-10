import Link from "next/link";
import Image from "next/image";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Lang } from "@/lib/lang";
import { getNavItems, getServices, siteText } from "@/lib/site/content";
import { pagePath } from "@/lib/site/i18n";
import { getSiteInfo, type SiteInfo } from "@/lib/site/info";
import { SiteHeader } from "./site-header";
import { SiteChatWidget, getWebWidgetKey } from "./chat-widget";
import { HtmlLang } from "./html-lang";
import { Container } from "./parts";
import { t } from "./dict";

/** Khung chung của website (đầu trang, chân trang, nút chat) cho từng ngôn ngữ. */
export async function SiteShell({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const [info, widgetKey] = await Promise.all([getSiteInfo(lang), getWebWidgetKey()]);
  return (
    <div className="flex min-h-svh flex-col">
      <HtmlLang lang={lang} />
      <SiteHeader lang={lang} hotlineDisplay={info.hotlineDisplay} telHref={info.telHref} />
      <main className="flex-1">{children}</main>
      <SiteFooter lang={lang} info={info} />
      <MobileActionBar lang={lang} info={info} hasChat={Boolean(widgetKey)} />
      {widgetKey && <SiteChatWidget widgetKey={widgetKey} lang={lang} />}
    </div>
  );
}

function SiteFooter({ lang, info }: { lang: Lang; info: SiteInfo }) {
  const d = t(lang);
  const s = siteText(lang);
  return (
    <footer className="border-t bg-muted/40 pb-20 md:pb-0">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <Image src="/brand/logo-144.webp" alt="" width={36} height={36} />
            <span className="font-bold">{s.fullName}</span>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{s.description}</p>
          {info.taxCode && (
            <p className="text-sm text-muted-foreground">
              {d.taxCode}: {info.taxCode}
            </p>
          )}
          {(info.zaloUrl || info.facebookUrl) && (
            <div className="flex gap-3 pt-1 text-sm font-medium">
              {info.zaloUrl && (
                <a href={info.zaloUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Zalo
                </a>
              )}
              {info.facebookUrl && (
                <a href={info.facebookUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Facebook
                </a>
              )}
            </div>
          )}
        </div>
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{d.footerServices}</h2>
          <ul className="space-y-2 text-muted-foreground">
            {getServices(lang).map((sv) => (
              <li key={sv.id}>
                <Link href={sv.href} className="hover:text-foreground">
                  {sv.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-3 text-sm">
          <h2 className="font-semibold">{d.footerContact}</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" /> {info.address}
            </li>
            <li className="flex gap-2">
              <Phone className="mt-0.5 size-4 shrink-0 text-primary" />
              <a href={info.telHref} className="font-medium text-foreground hover:underline">
                {info.hotlineDisplay}
              </a>
            </li>
            {info.email && (
              <li className="flex gap-2">
                <Mail className="mt-0.5 size-4 shrink-0 text-primary" />
                <a href={`mailto:${info.email}`} className="hover:text-foreground">
                  {info.email}
                </a>
              </li>
            )}
            {info.workingHours && (
              <li className="flex gap-2">
                <Clock className="mt-0.5 size-4 shrink-0 text-primary" /> {info.workingHours}
              </li>
            )}
          </ul>
        </div>
      </Container>
      <div className="border-t">
        <Container className="flex flex-col gap-3 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {s.fullName}
          </p>
          <nav aria-label={d.secondaryLinks} className="flex flex-wrap gap-x-4 gap-y-1">
            {getNavItems(lang)
              .slice(1)
              .map((item) => (
                <Link key={item.href} href={item.href} className="hover:text-foreground">
                  {item.label}
                </Link>
              ))}
            <Link href={pagePath(lang, "privacy")} className="hover:text-foreground">
              {d.privacy}
            </Link>
            <Link href="/login" className="hover:text-foreground">
              {d.staffLogin}
            </Link>
          </nav>
        </Container>
      </div>
    </footer>
  );
}

/** Thanh gọi / Zalo cố định dưới màn hình điện thoại. Chừa chỗ bên phải cho nút chat của bot. */
function MobileActionBar({ lang, info, hasChat }: { lang: Lang; info: SiteInfo; hasChat: boolean }) {
  const d = t(lang);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 grid gap-2 border-t bg-background/95 p-2 backdrop-blur md:hidden ${info.zaloUrl ? "grid-cols-2" : "grid-cols-1"} ${hasChat ? "pr-20" : ""}`}
    >
      <a
        href={info.telHref}
        className="flex items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground"
      >
        <Phone className="size-4" /> {d.callNow}
      </a>
      {info.zaloUrl && (
        <a
          href={info.zaloUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-full border py-2.5 text-sm font-semibold"
        >
          <MessageCircle className="size-4" /> {d.messageZalo}
        </a>
      )}
    </div>
  );
}
