import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  Car,
  GraduationCap,
  HandCoins,
  Handshake,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import type { Service, ServiceIcon } from "@/lib/site/catalog-shared";
import { getSiteInfo } from "@/lib/site/info";
import type { Lang } from "@/lib/lang";
import { t } from "./dict";
import { Photo, servicePhoto } from "./photo";
import type { PhotoName } from "@/lib/site/photos";

/** Vô lăng (lucide không có sẵn nên vẽ bằng SVG cùng phong cách nét). */
function SteeringWheel(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 14v7M10.2 11.2 3.4 9.6M13.8 11.2l6.8-1.6" />
    </svg>
  );
}

const icons: Record<ServiceIcon, LucideIcon | typeof SteeringWheel> = {
  steering: SteeringWheel,
  handshake: Handshake,
  building: Building2,
  car: Car,
  badge: BadgeCheck,
  loan: HandCoins,
  shield: ShieldCheck,
  training: GraduationCap,
  wrench: Wrench,
  briefcase: Briefcase,
};

export function ServiceGlyph({ icon, className }: { icon: ServiceIcon; className?: string }) {
  const Icon = icons[icon];
  return <Icon className={className} aria-hidden />;
}

export function Container({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)} {...props} />;
}

export function SectionHeading({
  eyebrow,
  title,
  text,
  className,
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl space-y-3", className)}>
      {eyebrow && <p className="text-sm font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>}
      <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{title}</h2>
      {text && <p className="text-[15px] leading-relaxed text-muted-foreground sm:text-base">{text}</p>}
    </div>
  );
}

/** Tiêu đề đầu trang cho các trang con. Có `photo`: ảnh nền phủ màu tối, chữ trắng. */
export function PageHero({ eyebrow, title, text, photo }: { eyebrow?: string; title: string; text?: string; photo?: PhotoName }) {
  if (photo) {
    return (
      <section className="relative isolate overflow-hidden bg-brand-black text-white">
        <Photo name={photo} alt="" sizes="100vw" priority className="absolute inset-0 -z-10 size-full" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-black/90 via-brand-black/70 to-brand-black/30" />
        <Container className="py-16 sm:py-24">
          {eyebrow && <p className="mb-3 text-sm font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>}
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">{title}</h1>
          {text && <p className="mt-4 max-w-2xl text-base text-white/80 sm:text-lg">{text}</p>}
        </Container>
      </section>
    );
  }
  return (
    <section className="border-b bg-muted/50">
      <Container className="py-12 sm:py-16">
        {eyebrow && <p className="mb-3 text-sm font-semibold tracking-wide text-primary uppercase">{eyebrow}</p>}
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h1>
        {text && <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{text}</p>}
      </Container>
    </section>
  );
}

export function ServiceCard({ service, lang }: { service: Service; lang: Lang }) {
  const photo = servicePhoto(service.id);
  return (
    <Link
      href={service.href}
      className="group flex flex-col overflow-hidden rounded-2xl border bg-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      {photo && (
        <div className="relative aspect-[16/9] overflow-hidden">
          <Photo
            name={photo}
            alt=""
            sizes="(min-width: 1024px) 360px, 50vw"
            className="size-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-4 sm:p-6">
        <span
          className={cn(
            "flex size-10 items-center justify-center rounded-xl sm:size-12",
            photo ? "relative z-10 -mt-9 bg-primary text-primary-foreground shadow-md sm:-mt-12" : "bg-primary/10 text-primary",
          )}
        >
          <ServiceGlyph icon={service.icon} className="size-5 sm:size-6" />
        </span>
        {/* Điện thoại: chỉ ảnh, biểu tượng + tên dịch vụ (2 cột) */}
        <p className="mt-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase max-sm:hidden">{service.audience}</p>
        <h3 className="mt-3 leading-snug font-bold sm:mt-1 sm:text-lg">{service.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground max-sm:hidden">{service.summary}</p>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-semibold text-primary sm:pt-5">
          {t(lang).viewDetails} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

/** Khối kêu gọi liên hệ cuối trang. */
export async function ContactCta({ lang, title, text }: { lang: Lang; title?: string; text?: string }) {
  const info = await getSiteInfo(lang);
  const d = t(lang);
  return (
    <section className="relative isolate overflow-hidden bg-brand-black text-white">
      <Photo name="cta" alt="" sizes="100vw" className="absolute inset-0 -z-10 size-full" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-black via-brand-black/85 to-brand-black/40" />
      <Container className="flex flex-col items-start gap-6 py-14 sm:py-16 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">{title ?? d.ctaTitle}</h2>
          <p className="text-white/70">{text ?? d.ctaText(info.hotlineDisplay, Boolean(info.zaloUrl))}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={info.telHref}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Phone className="size-4" /> {d.call} {info.hotlineDisplay}
          </a>
          {info.zaloUrl && (
          <a
            href={info.zaloUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-semibold transition-colors hover:bg-white/10"
          >
            <MessageCircle className="size-4" /> {d.messageZalo}
          </a>
          )}
        </div>
      </Container>
    </section>
  );
}

/** Thẻ tin tức dùng ở trang chủ, danh sách tin và tin liên quan. */
export function PostCardView({
  post,
}: {
  post: { href: string; title: string; excerpt: string | null; categoryLabel: string; coverUrl: string | null; date: string };
}) {
  return (
    <Link
      href={post.href}
      className="group flex flex-col overflow-hidden rounded-2xl border bg-card transition-all hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="aspect-[16/9] overflow-hidden bg-muted">
        {post.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
          <img
            src={post.coverUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          // Bài chưa có ảnh bìa: ảnh minh hoạ chung, phủ tối, kèm tên HTX.
          <div className="relative isolate flex size-full items-center justify-center bg-brand-black">
            <Photo name="news-hero" alt="" sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="absolute inset-0 -z-10 size-full" />
            <div className="absolute inset-0 -z-10 bg-brand-black/70" />
            <span className="text-lg font-bold tracking-widest text-white/90">VINADUONG</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium text-muted-foreground">
          <span className="font-semibold text-primary">{post.categoryLabel}</span> · {post.date}
        </p>
        <h3 className="mt-2 line-clamp-2 text-lg leading-snug font-bold group-hover:text-primary">{post.title}</h3>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>}
      </div>
    </Link>
  );
}

/** Thẻ sản phẩm ở trang Sản phẩm, trang chủ và sản phẩm liên quan. Không hiện giá: khách bấm "Xem thêm" rồi chat với nhân viên. */
export function ProductCardView({
  product,
}: {
  product: { href: string; name: string; imageUrl: string | null; category: { name: string } | null };
}) {
  return (
    <Link
      href={product.href}
      className="group flex flex-col overflow-hidden rounded-2xl border bg-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="flex aspect-square items-center justify-center overflow-hidden bg-white p-4">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
          <img
            src={product.imageUrl}
            alt=""
            loading="lazy"
            className="size-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <Package className="size-14 text-muted-foreground/40" aria-hidden />
        )}
      </div>
      <div className="flex flex-1 flex-col border-t p-4 text-center">
        {product.category && <p className="text-xs font-medium text-muted-foreground">{product.category.name}</p>}
        <h3 className="mt-1 line-clamp-2 flex-1 leading-snug font-bold group-hover:text-primary">{product.name}</h3>
        <span className="mt-3 inline-flex items-center justify-center gap-1.5 self-center rounded-full border border-primary/30 px-4 py-1.5 text-sm font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
          Xem thêm <ArrowRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}
