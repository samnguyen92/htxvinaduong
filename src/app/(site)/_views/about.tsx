import type { Metadata } from "next";
import { Handshake, ShieldCheck, Users } from "lucide-react";
import { Container, ContactCta, PageHero, SectionHeading } from "../_components/parts";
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
      <PageHero eyebrow={d.aboutTitle} title={s.fullName} text={d.aboutHero} />

      <section className="py-16 sm:py-20">
        <Container className="grid gap-10 md:grid-cols-[1fr_1.2fr] md:gap-16">
          <SectionHeading eyebrow={d.whoEyebrow} title={d.whoTitle} />
          <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            {d.whoText(s.fullName).map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-y bg-muted/50 py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeading eyebrow={d.valuesEyebrow} title={d.valuesTitle} />
          <ul className="grid gap-5 md:grid-cols-3">
            {d.values.map((v, i) => {
              const Icon = icons[i] ?? ShieldCheck;
              return (
                <li key={v.title} className="rounded-2xl border bg-background p-6">
                  <Icon className="size-7 text-primary" aria-hidden />
                  <h3 className="mt-4 text-lg font-semibold">{v.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{v.text}</p>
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
            <ul className="space-y-3 text-[15px]">
              {services.map((sv) => (
                <li key={sv.id} className="flex gap-3">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span>
                    <span className="font-semibold">{sv.title}:</span>{" "}
                    <span className="text-muted-foreground">{sv.summary}</span>
                  </span>
                </li>
              ))}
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
