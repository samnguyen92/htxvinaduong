import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, MessageCircle, Phone } from "lucide-react";
import { Container, ContactCta, ServiceCard, ServiceGlyph } from "../../_components/parts";
import { getService, services } from "@/lib/site/content";
import { getSiteInfo } from "@/lib/site/info";
import { ContactForm } from "../../_components/contact-form";

export const dynamicParams = false;

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata(props: PageProps<"/dich-vu/[slug]">): Promise<Metadata> {
  const service = getService((await props.params).slug);
  if (!service) return {};
  return { title: service.title, description: service.summary };
}

export default async function ServicePage(props: PageProps<"/dich-vu/[slug]">) {
  const service = getService((await props.params).slug);
  if (!service) notFound();
  const others = services.filter((s) => s.slug !== service.slug);
  const info = await getSiteInfo();

  return (
    <>
      <section className="border-b bg-muted/50">
        <Container className="py-10 sm:py-14">
          <Link href="/dich-vu" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Tất cả dịch vụ
          </Link>
          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <ServiceGlyph icon={service.icon} className="size-7" />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-wide text-primary uppercase">{service.audience}</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{service.title}</h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{service.intro}</p>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_20rem] lg:gap-14">
          <div className="space-y-12">
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <h2 className="text-xl font-bold">Quyền lợi</h2>
                <ul className="mt-4 space-y-3">
                  {service.benefits.map((b) => (
                    <li key={b} className="flex gap-3 text-[15px]">
                      <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /> {b}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="text-xl font-bold">Cần chuẩn bị</h2>
                <ul className="mt-4 space-y-3">
                  {service.requirements.map((r) => (
                    <li key={r} className="flex gap-3 text-[15px]">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/50" /> {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold">Quy trình</h2>
              <ol className="mt-5 grid gap-4 sm:grid-cols-2">
                {service.steps.map((step, i) => (
                  <li key={step.title} className="flex gap-4 rounded-2xl border p-5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-black text-sm font-bold text-white">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="font-semibold">{step.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <h2 className="text-xl font-bold">Câu hỏi thường gặp</h2>
              <div className="mt-4 divide-y rounded-2xl border">
                {service.faqs.map((f) => (
                  <details key={f.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                      {f.q}
                      <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>

          <aside>
            <div className="rounded-2xl border bg-card p-6 shadow-sm">
              <h2 className="text-lg font-bold">Đăng ký tư vấn</h2>
              <p className="mt-1 mb-5 text-sm leading-relaxed text-muted-foreground">
                Để lại số điện thoại, nhân viên sẽ gọi lại báo giá và hướng dẫn thủ tục.
              </p>
              <ContactForm compact service={service.slug} need={service.intent} hotlineDisplay={info.hotlineDisplay} />
              <div className="mt-5 grid gap-2 border-t pt-5">
                <a
                  href={info.telHref}
                  className="flex items-center justify-center gap-2 rounded-full border py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
                >
                  <Phone className="size-4" /> Gọi {info.hotlineDisplay}
                </a>
                {info.zaloUrl && (
                  <a
                    href={info.zaloUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-full border py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
                  >
                    <MessageCircle className="size-4" /> Nhắn Zalo
                  </a>
                )}
              </div>
            </div>
          </aside>
        </Container>
      </section>

      <section className="border-t bg-muted/50 py-12 sm:py-16">
        <Container className="space-y-6">
          <h2 className="text-xl font-bold">Dịch vụ khác</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {others.map((s) => (
              <ServiceCard key={s.slug} service={s} />
            ))}
          </div>
        </Container>
      </section>

      <ContactCta />
    </>
  );
}
