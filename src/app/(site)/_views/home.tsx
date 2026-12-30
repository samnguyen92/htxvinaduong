import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, FileCheck2, LifeBuoy, MapPin, MessagesSquare, Phone, UserPlus, type LucideIcon } from "lucide-react";
import { loadDriverPage } from "@/lib/site/driver-page";
import { DRIVER_PAGE_PATH } from "@/lib/site/driver-page-shared";
import { Container, ContactCta, PostCardView, ProductCardView, SectionHeading, ServiceCard } from "../_components/parts";
import { t } from "../_components/dict";
import { Photo } from "../_components/photo";
import type { Lang } from "@/lib/lang";
import { getReasons, siteText } from "@/lib/site/content";
import { getServices, listProducts } from "@/lib/site/catalog";
import { PRODUCTS_PATH } from "@/lib/site/catalog-shared";
import { alternates, pagePath } from "@/lib/site/i18n";
import { getSiteInfo } from "@/lib/site/info";
import { latestPosts, type PostCard } from "@/lib/site/posts";
import { toCardView } from "@/lib/site/post-card";
import { appUrl } from "@/lib/channels/store";

/** Không để lỗi CSDL làm hỏng trang chủ (ví dụ khi build không kết nối được CSDL). */
async function safeLatestPosts(): Promise<PostCard[]> {
  try {
    return await latestPosts(3);
  } catch (err) {
    console.error("[home] Không tải được tin mới:", err);
    return [];
  }
}

export function homeMetadata(lang: Lang): Metadata {
  const s = siteText(lang);
  return {
    title: { absolute: `${s.name} – ${t(lang).homeTitle}` },
    description: s.description,
    alternates: alternates(lang, "home"),
  };
}

/** Biểu tượng cho các lý do chọn HTX (theo thứ tự). */
const REASON_ICONS: LucideIcon[] = [FileCheck2, Clock, LifeBuoy, MessagesSquare];

export async function HomeView({ lang }: { lang: Lang }) {
  const d = t(lang);
  const s = siteText(lang);
  const [posts, info, services, products, driverPage] = await Promise.all([
    safeLatestPosts(),
    getSiteInfo(lang),
    getServices(lang),
    // Sản phẩm chỉ có bản tiếng Việt.
    lang === "vi" ? listProducts(undefined, 4) : [],
    // Trang đăng ký tài xế chỉ có bản tiếng Việt.
    lang === "vi" ? loadDriverPage() : undefined,
  ]);
  const showDriver = Boolean(driverPage?.enabled);
  const base = appUrl();
  // Dữ liệu có cấu trúc giúp Google hiện đúng tên, địa chỉ, số điện thoại của HTX.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: s.fullName,
    alternateName: s.name,
    description: s.description,
    url: `${base}${pagePath(lang, "home") === "/" ? "" : pagePath(lang, "home")}`,
    logo: `${base}/brand/logo-256.png`,
    image: `${base}/brand/og.png`,
    telephone: info.hotline,
    ...(info.email ? { email: info.email } : {}),
    ...(info.taxCode ? { taxID: info.taxCode } : {}),
    address: { "@type": "PostalAddress", streetAddress: info.address, addressLocality: d.city, addressCountry: "VN" },
    areaServed: d.city,
    sameAs: [info.zaloUrl, info.facebookUrl].filter(Boolean),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      {/* Mở đầu */}
      <section className="relative isolate overflow-hidden bg-brand-black text-white">
        <Photo name="home-hero" alt={d.heroPhotoAlt} sizes="100vw" priority className="absolute inset-0 -z-10 size-full" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-black/90 via-brand-black/70 to-brand-black/20" />
        <Container className="flex min-h-[520px] flex-col justify-center gap-6 py-16 sm:min-h-[600px]">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-black/30 px-3 py-1 text-xs font-medium text-white/85 backdrop-blur">
            <MapPin className="size-3.5 text-primary" /> {d.city}
          </p>
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-6xl">
            {d.heroTitle.before}
            <span className="text-primary">{d.heroTitle.brand}</span>
            {d.heroTitle.after}
          </h1>
          <p className="max-w-xl text-lg text-white/80">{s.tagline}.</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={pagePath(lang, "services")}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-opacity hover:opacity-90"
            >
              {d.seeServices} <ArrowRight className="size-4" />
            </Link>
            {showDriver && (
              <Link
                href={DRIVER_PAGE_PATH}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-brand-black transition-opacity hover:opacity-90"
              >
                <UserPlus className="size-4" /> Đăng ký tài xế
              </Link>
            )}
            <a
              href={info.telHref}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold backdrop-blur transition-colors hover:bg-white/20"
            >
              <Phone className="size-4" /> {info.hotlineDisplay}
            </a>
          </div>
        </Container>
      </section>

      {/* Dịch vụ */}
      <section className="py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeading eyebrow={d.servicesEyebrow} title={d.servicesTitle} />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {services.map((sv) => (
              <ServiceCard key={sv.id} service={sv} lang={lang} />
            ))}
          </div>
          {showDriver && driverPage && (
            <div className="relative isolate flex flex-col gap-5 overflow-hidden rounded-3xl bg-primary px-6 py-8 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-10">
              <Photo name="driver-hero" alt="" sizes="(min-width: 1152px) 1104px, 100vw" className="absolute inset-0 -z-10 size-full" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary via-primary/80 to-primary/10" />
              <div className="space-y-1.5">
                <p className="text-xl font-bold sm:text-2xl">Bạn là tài xế? Đăng ký chạy xe cùng HTX</p>
                <p className="text-sm text-primary-foreground/90 sm:text-[15px]">
                  Hỗ trợ đăng ký {driverPage.apps.length ? driverPage.apps.join(", ") : "app"} miễn phí
                </p>
              </div>
              <Link
                href={DRIVER_PAGE_PATH}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-primary transition-opacity hover:opacity-90"
              >
                Đăng ký tài xế <ArrowRight className="size-4" />
              </Link>
            </div>
          )}
        </Container>
      </section>

      {/* Sản phẩm */}
      {products.length > 0 && (
        <section className="border-t py-16 sm:py-20">
          <Container className="space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionHeading eyebrow="Sản phẩm" title="Sản phẩm cho xe của bạn" />
              <Link href={PRODUCTS_PATH} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                Xem tất cả sản phẩm <ArrowRight className="size-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {products.map((p) => (
                <ProductCardView key={p.id} product={p} />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Lý do chọn */}
      <section className="border-y bg-muted/50 py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeading eyebrow={d.whyEyebrow} title={d.whyTitle} />
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {getReasons(lang).map((r, i) => {
              const Icon = REASON_ICONS[i % REASON_ICONS.length]!;
              return (
                <li key={r.title} className="rounded-2xl border bg-background p-4 sm:p-5">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-3 font-semibold">{r.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{r.text}</p>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      {/* Tin mới */}
      {posts.length > 0 && (
        <section className="py-16 sm:py-20">
          <Container className="space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionHeading eyebrow={d.newsEyebrow} title={d.latestNews} text={d.newsOnlyVi || undefined} />
              <Link
                href={pagePath(lang, "news")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                {d.allNews} <ArrowRight className="size-4" />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((p) => (
                <PostCardView key={p.id} post={toCardView(p, lang)} />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* Giới thiệu ngắn */}
      <section className="py-16 sm:py-20">
        <Container className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
          <Photo
            name="home-about"
            alt={d.aboutPhotoAlt}
            sizes="(min-width: 1152px) 528px, (min-width: 768px) 45vw, 100vw"
            className="aspect-[4/3] w-full rounded-3xl shadow-lg"
          />
          <div className="space-y-4">
            <SectionHeading eyebrow={d.aboutEyebrow} title={s.fullName} text={d.aboutShort} />
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" /> {info.address}
            </p>
            <Link
              href={pagePath(lang, "about")}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              {d.learnMore} <ArrowRight className="size-4" />
            </Link>
          </div>
        </Container>
      </section>

      <ContactCta lang={lang} />
    </>
  );
}
