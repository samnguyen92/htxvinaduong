import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, MessageCircle, Phone } from "lucide-react";
import { Container, ContactCta, PageHero, ServiceCard, ServiceGlyph } from "../_components/parts";
import { ContactForm } from "../_components/contact-form";
import { Photo, servicePhoto } from "../_components/photo";
import { t } from "../_components/dict";
import type { Lang } from "@/lib/lang";
import { getServices } from "@/lib/site/catalog";
import type { Service } from "@/lib/site/catalog-shared";
import { alternates, pagePath, serviceAlternates } from "@/lib/site/i18n";
import { getContactForm } from "@/lib/site/contact-form";
import { getSiteInfo } from "@/lib/site/info";

export function servicesMetadata(lang: Lang): Metadata {
  const d = t(lang);
  return { title: d.servicesPageTitle, description: d.servicesPageDescription, alternates: alternates(lang, "services") };
}

export async function ServicesView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const services = await getServices(lang);
  return (
    <>
      <PageHero eyebrow={d.servicesPageTitle} title={d.servicesHeroTitle} text={d.servicesHeroText} photo="services-hero" />
      <section className="py-16 sm:py-20">
        <Container className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {services.map((s) => (
            <ServiceCard key={s.id} service={s} lang={lang} />
          ))}
        </Container>
      </section>
      <ContactCta lang={lang} />
    </>
  );
}

export function serviceMetadata(lang: Lang, service: Service): Metadata {
  return { title: service.title, description: service.summary, alternates: serviceAlternates(lang, service.slugs) };
}

export async function ServiceView({ lang, service }: { lang: Lang; service: Service }) {
  const d = t(lang);
  const [all, info, form] = await Promise.all([getServices(lang), getSiteInfo(lang), getContactForm(lang, "service")]);
  // Gợi ý 3 dịch vụ kế tiếp (vòng lại đầu danh sách) để trang không quá dài.
  const at = all.findIndex((s) => s.id === service.id);
  const others = [...all.slice(at + 1), ...all.slice(0, Math.max(at, 0))].slice(0, 3);
  const photo = servicePhoto(service.id);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-brand-black text-white">
        {photo && <Photo name={photo} alt="" sizes="100vw" priority className="absolute inset-0 -z-10 size-full" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-black/95 via-brand-black/75 to-brand-black/30" />
        <Container className="py-10 sm:py-16">
          <Link href={pagePath(lang, "services")} className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white">
            <ArrowLeft className="size-4" /> {d.allServices}
          </Link>
          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
              <ServiceGlyph icon={service.icon} className="size-7" />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-wide text-primary uppercase">{service.audience}</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-5xl">{service.title}</h1>
              <p className="mt-4 max-w-2xl text-base text-white/80 sm:text-lg">{service.intro}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#dang-ky-dich-vu"
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg hover:opacity-90"
                >
                  {form.title}
                </a>
                <a
                  href={info.telHref}
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold backdrop-blur hover:bg-white/20"
                >
                  <Phone className="size-4" /> {info.hotlineDisplay}
                </a>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_20rem] lg:gap-14">
          <div className="space-y-12">
            {service.benefits.length > 0 && (
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">{d.benefits}</h2>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {service.benefits.map((b, i) => (
                    <li key={`${i}-${b}`} className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-[15px] font-medium">
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /> {b}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {service.steps.length > 0 && (
              <div className="rounded-3xl bg-brand-black p-6 text-white sm:p-8">
                <h2 className="text-xl font-bold sm:text-2xl">{d.process}</h2>
                <ol className="mt-6 grid gap-6 sm:grid-cols-2">
                  {service.steps.map((step, i) => (
                    <li key={`${i}-${step.title}`} className="flex gap-4">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-bold">{i + 1}</span>
                      <div>
                        <h3 className="font-semibold">{step.title}</h3>
                        {step.text && <p className="mt-1 text-sm text-white/65">{step.text}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {service.requirements.length > 0 && (
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">{d.requirements}</h2>
                <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {service.requirements.map((r, i) => (
                    <li key={`${i}-${r}`} className="flex gap-2.5 text-[15px]">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" /> {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {service.faqs.length > 0 && (
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">{d.faq}</h2>
              <div className="mt-4 divide-y rounded-2xl border">
                {service.faqs.map((f, i) => (
                  <details key={`${i}-${f.q}`} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                      {f.q}
                      <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
            )}
          </div>

          <aside id="dang-ky-dich-vu" className="scroll-mt-24">
            <div className="rounded-2xl border bg-card p-6 shadow-sm lg:sticky lg:top-24">
              <h2 className="text-lg font-bold">{form.title}</h2>
              <p className="mt-1 mb-5 text-sm leading-relaxed text-muted-foreground">{form.text}</p>
              <ContactForm
                lang={lang}
                config={form}
                placement="service"
                compact
                service={service.id}
                need={service.intent}
                hotlineDisplay={info.hotlineDisplay}
              />
              <div className="mt-5 grid gap-2 border-t pt-5">
                <a
                  href={info.telHref}
                  className="flex items-center justify-center gap-2 rounded-full border py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
                >
                  <Phone className="size-4" /> {d.call} {info.hotlineDisplay}
                </a>
                {info.zaloUrl && (
                  <a
                    href={info.zaloUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-full border py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
                  >
                    <MessageCircle className="size-4" /> {d.messageZalo}
                  </a>
                )}
              </div>
            </div>
          </aside>
        </Container>
      </section>

      {others.length > 0 && (
      <section className="border-t bg-muted/50 py-12 sm:py-16">
        <Container className="space-y-6">
          <h2 className="text-xl font-bold">{d.otherServices}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {others.map((s) => (
              <ServiceCard key={s.id} service={s} lang={lang} />
            ))}
          </div>
        </Container>
      </section>
      )}

      <ContactCta lang={lang} />
    </>
  );
}
