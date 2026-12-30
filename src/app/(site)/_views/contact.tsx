import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Container, PageHero } from "../_components/parts";
import { ContactForm } from "../_components/contact-form";
import { t } from "../_components/dict";
import type { Lang } from "@/lib/lang";
import { siteText } from "@/lib/site/content";
import { alternates } from "@/lib/site/i18n";
import { getContactForm } from "@/lib/site/contact-form";
import { getSiteInfo } from "@/lib/site/info";

export function contactMetadata(lang: Lang): Metadata {
  const d = t(lang);
  return { title: d.contactTitle, description: d.contactDescription(siteText(lang).name), alternates: alternates(lang, "contact") };
}

export async function ContactView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const [info, form] = await Promise.all([getSiteInfo(lang), getContactForm(lang, "contact")]);
  // Bản đồ luôn tìm theo địa chỉ tiếng Việt cho chính xác.
  const viAddress = (await getSiteInfo("vi")).address;
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(viAddress)}&z=16&output=embed&hl=${lang}`;
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(viAddress)}`;

  const items = [
    { icon: Phone, label: d.hotline, value: info.hotlineDisplay, href: info.telHref },
    ...(info.zaloUrl ? [{ icon: MessageCircle, label: "Zalo", value: d.zaloValue, href: info.zaloUrl, external: true }] : []),
    ...(info.email ? [{ icon: Mail, label: "Email", value: info.email, href: `mailto:${info.email}` }] : []),
    { icon: MapPin, label: d.office, value: info.address, href: mapLink, external: true },
    ...(info.workingHours ? [{ icon: Clock, label: d.workingHours, value: info.workingHours }] : []),
  ] as { icon: typeof Phone; label: string; value: string; href?: string; external?: boolean }[];

  return (
    <>
      <PageHero eyebrow={d.contactTitle} title={d.contactHeroTitle} text={d.contactHeroText} photo="contact-hero" />
      <section className="py-12 sm:py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
          <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
            <h2 className="text-xl font-bold">{form.title}</h2>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">{form.text}</p>
            <ContactForm lang={lang} config={form} placement="contact" hotlineDisplay={info.hotlineDisplay} />
          </div>

          <ul className="space-y-3">
            {items.map((it) => {
              const body = (
                <>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <it.icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">{it.label}</span>
                    <span className="mt-0.5 block font-semibold break-words">{it.value}</span>
                  </span>
                </>
              );
              const cls = "flex items-center gap-4 rounded-2xl border p-4";
              return (
                <li key={it.label}>
                  {it.href ? (
                    <a
                      href={it.href}
                      {...(it.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className={`${cls} transition-colors hover:border-primary/40 hover:bg-muted/50`}
                    >
                      {body}
                    </a>
                  ) : (
                    <div className={cls}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Container>
      </section>
      <section className="pb-12 sm:pb-16">
        <Container>
          <div className="overflow-hidden rounded-2xl border bg-muted">
            <iframe
              title={d.mapTitle(info.address)}
              src={mapSrc}
              className="h-80 w-full sm:h-96"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </Container>
      </section>
    </>
  );
}
