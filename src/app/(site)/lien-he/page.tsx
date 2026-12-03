import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Container, PageHero } from "../_components/parts";
import { ContactForm } from "../_components/contact-form";
import { site } from "@/lib/site/content";
import { getSiteInfo } from "@/lib/site/info";

export const metadata: Metadata = {
  title: "Liên hệ",
  description: `Địa chỉ, hotline, Zalo và form đăng ký tư vấn của ${site.name}.`,
};

export default async function ContactPage() {
  const info = await getSiteInfo();
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(info.address)}&z=16&output=embed`;
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.address)}`;

  const items = [
    { icon: Phone, label: "Hotline", value: info.hotlineDisplay, href: info.telHref },
    ...(info.zaloUrl ? [{ icon: MessageCircle, label: "Zalo", value: "Nhắn tin qua Zalo", href: info.zaloUrl, external: true }] : []),
    ...(info.email ? [{ icon: Mail, label: "Email", value: info.email, href: `mailto:${info.email}` }] : []),
    { icon: MapPin, label: "Văn phòng", value: info.address, href: mapLink, external: true },
    ...(info.workingHours ? [{ icon: Clock, label: "Giờ làm việc", value: info.workingHours }] : []),
  ] as { icon: typeof Phone; label: string; value: string; href?: string; external?: boolean }[];

  return (
    <>
      <PageHero
        eyebrow="Liên hệ"
        title="Liên hệ với Vinaduong"
        text="Để lại thông tin, nhân viên sẽ gọi lại tư vấn. Bạn cũng có thể gọi, nhắn Zalo hoặc chat với trợ lý tự động ở góc màn hình."
      />
      <section className="py-12 sm:py-16">
        <Container className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
          <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
            <h2 className="text-xl font-bold">Đăng ký tư vấn</h2>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">Chúng tôi sẽ liên hệ lại trong giờ làm việc.</p>
            <ContactForm hotlineDisplay={info.hotlineDisplay} />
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
              title={`Bản đồ: ${info.address}`}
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
