import type { Metadata } from "next";
import Link from "next/link";
import { Handshake, ShieldCheck, Users } from "lucide-react";
import { Container, ContactCta, PageHero, SectionHeading, ServiceGlyph } from "../_components/parts";
import { Photo, servicePhoto } from "../_components/photo";
import { t } from "../_components/dict";
import type { Lang } from "@/lib/lang";
import { siteText } from "@/lib/site/content";
import { getServices } from "@/lib/site/catalog";
import { alternates } from "@/lib/site/i18n";
import { getSiteInfo } from "@/lib/site/info";

export function aboutMetadata(lang: Lang): Metadata {
  const d = t(lang);
  return { title: d.aboutTitle, description: d.aboutDescription(siteText(lang).fullName), alternates: alternates(lang, "about") };
}

// TODO nội dung: thay bằng lịch sử, quy mô, giấy phép thật của HTX.
const icons = [ShieldCheck, Handshake, Users];

export async function AboutView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const s = siteText(lang);
  const [info, services] = await Promise.all([getSiteInfo(lang), getServices(lang)]);
  return (
    <>
      <PageHero eyebrow={d.aboutTitle} title={s.fullName} text={d.aboutHero} photo="about-hero" />

      <section className="py-16 sm:py-20">
        <Container className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <Photo
            name="about-who"
            alt={d.whoPhotoAlt}
            sizes="(min-width: 1152px) 528px, (min-width: 768px) 45vw, 100vw"
            className="aspect-[4/3] w-full rounded-3xl shadow-lg"
          />
          <div className="space-y-4">
            <SectionHeading eyebrow={d.whoEyebrow} title={d.whoTitle} />
            <p className="text-[15px] leading-relaxed text-muted-foreground sm:text-base">{d.whoText(s.fullName)}</p>
          </div>
        </Container>
      </section>

      <section className="border-y bg-muted/50 py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeading eyebrow={d.valuesEyebrow} title={d.valuesTitle} />
          <ul className="grid gap-3 sm:gap-5 md:grid-cols-3">
            {d.values.map((v, i) => {
              const Icon = icons[i] ?? ShieldCheck;
              return (
                <li key={v.title} className="flex gap-4 rounded-2xl border bg-background p-5 md:flex-col md:p-6">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">{v.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{v.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="grid gap-10 md:grid-cols-2 md:gap-16">
          <div className="space-y-4">
            <SectionHeading eyebrow={d.fieldsEyebrow} title={d.fieldsTitle} />
            <ul className="grid grid-cols-2 gap-3">
              {services.map((sv) => {
                const photo = servicePhoto(sv.id);
                return (
                  <li key={sv.id}>
                    <Link
                      href={sv.href}
                      className="group flex items-center gap-3 rounded-xl border p-2 pr-3 text-sm font-semibold transition-colors hover:border-primary/40 hover:bg-muted/50"
                    >
                      <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 text-primary">
                        {photo ? (
                          <Photo name={photo} alt="" sizes="48px" className="size-full" />
                        ) : (
                          <ServiceGlyph icon={sv.icon} className="size-5" />
                        )}
                      </span>
                      <span className="leading-snug group-hover:text-primary">{sv.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="space-y-4">
            <SectionHeading eyebrow={d.infoEyebrow} title={d.infoTitle} />
            <dl className="divide-y rounded-2xl border text-sm">
              {[
                [d.fullNameLabel, s.fullName],
                [d.headOffice, info.address],
                [d.hotline, info.hotlineDisplay],
                ...(info.workingHours ? [[d.workingHours, info.workingHours]] : []),
                ...(info.email ? [["Email", info.email]] : []),
                ...(info.taxCode ? [[d.taxCode, info.taxCode]] : []),
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[8rem_1fr] gap-3 px-5 py-3.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      <ContactCta lang={lang} title={d.becomeMember} />
    </>
  );
}
