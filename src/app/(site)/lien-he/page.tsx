import type { Metadata } from "next";
import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { Container, PageHero } from "../_components/parts";
import { site, telHref } from "@/lib/site/content";

export const metadata: Metadata = {
  title: "Liên hệ",
  description: `Địa chỉ, hotline và Zalo của ${site.name}.`,
};

export default function ContactPage() {
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&z=16&output=embed`;
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery)}`;

  const items = [
    { icon: Phone, label: "Hotline", value: site.hotlineDisplay, href: telHref },
    { icon: MessageCircle, label: "Zalo", value: "Nhắn tin qua Zalo", href: site.zaloUrl, external: true },
    { icon: MapPin, label: "Văn phòng", value: site.address, href: mapLink, external: true },
    { icon: Clock, label: "Giờ làm việc", value: site.workingHours },
  ];

  return (
    <>
      <PageHero
        eyebrow="Liên hệ"
        title="Liên hệ với Vinaduong"
        text="Gọi điện, nhắn Zalo hoặc ghé văn phòng. Bạn cũng có thể chat với trợ lý tự động ở góc màn hình bất cứ lúc nào."
      />
      <section className="py-12 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[22rem_1fr]">
          <ul className="space-y-3">
            {items.map((it) => {
              const body = (
                <>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <it.icon className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">{it.label}</span>
                    <span className="mt-0.5 block font-semibold">{it.value}</span>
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
          <div className="overflow-hidden rounded-2xl border bg-muted">
            <iframe
              title={`Bản đồ: ${site.address}`}
              src={mapSrc}
              className="h-80 w-full lg:h-full lg:min-h-[26rem]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </Container>
      </section>
    </>
  );
}
