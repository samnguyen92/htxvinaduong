import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  Award,
  BadgePercent,
  Car,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  LifeBuoy,
  MessageCircle,
  Phone,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getSiteInfo } from "@/lib/site/info";
import { loadDriverPage } from "@/lib/site/driver-page";
import { DRIVER_PAGE_PATH, fillDeposit, formatVndAmount } from "@/lib/site/driver-page-shared";
import { Container } from "../../_components/parts";
import { Photo } from "../../_components/photo";
import { DriverSignupForm } from "./driver-form";

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadDriverPage();
  return {
    title: "Đăng ký tài xế",
    description: page.heroText.slice(0, 160),
    alternates: { canonical: DRIVER_PAGE_PATH },
    ...(page.enabled ? {} : { robots: { index: false } }),
  };
}

const ICONS: LucideIcon[] = [FileCheck2, Award, Smartphone, Car, LifeBuoy, BadgePercent];

/** Tiêu đề mục: ít chữ, không đoạn giới thiệu. */
function Heading({ eyebrow, title, light }: { eyebrow: string; title: string; light?: boolean }) {
  return (
    <div className="space-y-2">
      <p className={`text-sm font-semibold tracking-wide uppercase ${light ? "text-white/70" : "text-primary"}`}>{eyebrow}</p>
      <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{title}</h2>
    </div>
  );
}

export default async function DriverSignupPage() {
  const [page, info] = await Promise.all([loadDriverPage(), getSiteInfo("vi")]);
  if (!page.enabled) notFound();
  const fill = (s: string) => fillDeposit(s, page.deposit);
  const deposit = page.deposit > 0 ? formatVndAmount(page.deposit) : null;
  const chips = [
    page.apps.length ? `Đăng ký ${page.apps.slice(0, 3).join(", ")} miễn phí` : null,
    "Có xe hay chưa có xe đều được",
    deposit ? `Đặt cọc ${deposit}` : null,
  ].filter((c): c is string => !!c);

  return (
    <>
      {/* Đầu trang: ảnh tài xế làm nền */}
      <section className="relative isolate overflow-hidden bg-neutral-900 text-white">
        <Photo
          name="driver-hero"
          alt="Tài xế ngồi sau vô lăng ô tô"
          sizes="100vw"
          priority
          className="absolute inset-0 -z-10 size-full"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/60 to-black/10" />
        <Container className="flex min-h-[520px] flex-col justify-center py-16 sm:min-h-[600px]">
          <p className="mb-3 inline-flex w-fit rounded-full bg-primary px-3 py-1 text-xs font-semibold tracking-wide uppercase">
            Tuyển tài xế
          </p>
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">{page.heroTitle}</h1>
          {page.heroText && <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">{fill(page.heroText)}</p>}
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#dang-ky"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground shadow-lg hover:opacity-90"
            >
              Đăng ký ngay
            </a>
            <a
              href={info.telHref}
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 py-3.5 text-sm font-semibold backdrop-blur hover:bg-white/20"
            >
              <Phone className="size-4" /> {info.hotlineDisplay}
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2 text-sm">
            {chips.map((c) => (
              <li key={c} className="flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 backdrop-blur">
                <CheckCircle2 className="size-4 text-emerald-400" /> {c}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Ưu điểm: ảnh xe + danh sách ngắn (chỉ tiêu đề, mô tả hiện khi rê chuột) */}
      <section className="py-14 sm:py-20">
        <Container className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="relative">
            <Photo
              name="driver-fleet"
              alt="Ô tô chạy dịch vụ trên phố"
              sizes="(min-width: 1024px) 480px, (min-width: 640px) 560px, 100vw"
              className="aspect-[4/3] w-full max-w-[560px] rounded-3xl shadow-xl max-lg:mx-auto lg:aspect-[4/5]"
            />
            <div className="absolute -bottom-5 left-5 rounded-2xl bg-primary px-5 py-3 text-primary-foreground shadow-lg sm:left-8">
              <p className="text-2xl font-bold">Uy tín</p>
              <p className="text-sm text-primary-foreground/85">nhiều năm trong nghề</p>
            </div>
          </div>
          <div className="space-y-7">
            <Heading eyebrow="Vì sao chọn Vinaduong" title="Chạy xe yên tâm cùng hợp tác xã" />
            <ul className="grid grid-cols-2 gap-3">
              {page.advantages.map((a, i) => {
                const Icon = ICONS[i % ICONS.length]!;
                return (
                  <li key={a.title} className="flex flex-col gap-2.5 rounded-2xl border bg-card p-3.5 sm:flex-row sm:items-center sm:gap-3 sm:p-4" title={a.text ? fill(a.text) : undefined}>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </span>
                    <span className="text-sm leading-snug font-semibold sm:text-base">{fill(a.title)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </Container>
      </section>

      {/* Các bước: nền ảnh đường phố */}
      {page.steps.length > 0 && (
        <section className="relative isolate overflow-hidden bg-neutral-900 py-14 text-white sm:py-20">
          <Photo name="driver-road" alt="" sizes="100vw" className="absolute inset-0 -z-10 size-full" />
          <div className="absolute inset-0 -z-10 bg-neutral-950/80" />
          <Container className="space-y-10">
            <Heading eyebrow="Quy trình" title={`${page.steps.length} bước để bắt đầu chạy xe`} light />
            <ol className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4">
              {page.steps.map((s, i) => (
                <li key={s.title} className="relative">
                  {i < page.steps.length - 1 && (
                    <span aria-hidden className="absolute top-6 left-14 hidden h-px w-[calc(100%-2.5rem)] bg-white/25 lg:block" />
                  )}
                  <span className="relative flex size-10 items-center justify-center rounded-full bg-primary font-bold shadow-lg sm:size-12 sm:text-lg">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 font-semibold sm:mt-4 sm:text-lg">{fill(s.title)}</h3>
                  {s.text && <p className="mt-1 text-sm text-white/70">{fill(s.text)}</p>}
                </li>
              ))}
            </ol>
          </Container>
        </section>
      )}

      {/* Hồ sơ + đặt cọc */}
      <section className="py-14 sm:py-20" id="ho-so">
        <Container className="grid items-start gap-10 lg:grid-cols-[1fr_1.15fr]">
          <div className="space-y-6">
            <Heading eyebrow="Chuẩn bị" title="Hồ sơ cần mang theo" />
            <Photo
              name="driver-docs"
              alt="Chuẩn bị giấy tờ, ký hợp đồng"
              sizes="(min-width: 1024px) 480px, 100vw"
              className="aspect-[4/3] w-full rounded-3xl shadow-lg"
            />
          </div>
          <div className="grid gap-4">
            <DocList title="Giấy tờ tài xế" items={page.driverDocs} />
            {page.carDocs.length > 0 && <DocList title="Giấy tờ xe (nếu có xe riêng)" items={page.carDocs} />}
            {deposit && (
              <div className="flex items-center gap-4 rounded-2xl bg-primary p-5 text-primary-foreground">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Wallet className="size-6" />
                </span>
                <div>
                  <p className="text-sm text-primary-foreground/80">Đặt cọc cho hợp tác xã</p>
                  <p className="text-2xl font-bold">{deposit}</p>
                  {page.depositNote && <p className="mt-1 text-xs text-primary-foreground/80">{fill(page.depositNote)}</p>}
                </div>
              </div>
            )}
          </div>
        </Container>
      </section>

      {/* Form: nền ảnh xe trên phố lúc chiều tối */}
      <section id="dang-ky" className="relative isolate scroll-mt-20 overflow-hidden bg-neutral-900 py-14 sm:py-20">
        <Photo name="driver-night" alt="" sizes="100vw" className="absolute inset-0 -z-10 size-full" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-neutral-950/90 to-neutral-950/60" />
        <Container className="grid gap-8 lg:grid-cols-[1fr_1.3fr] lg:items-center">
          <div className="space-y-5 text-white">
            <Heading eyebrow="Đăng ký" title="Để lại thông tin, HTX gọi lại tư vấn" light />
            <p className="text-white/75">Gọi lại trong giờ làm việc: {info.workingHours}</p>
            <div className="flex flex-wrap gap-3">
              <a href={info.telHref} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-neutral-900 hover:bg-white/90">
                <Phone className="size-4" /> {info.hotlineDisplay}
              </a>
              {info.zaloUrl && (
                <a
                  href={info.zaloUrl}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-3 text-sm font-semibold hover:bg-white/10"
                >
                  <MessageCircle className="size-4" /> Nhắn Zalo
                </a>
              )}
            </div>
          </div>
          <div className="rounded-2xl bg-background p-5 shadow-2xl sm:p-6">
            <DriverSignupForm apps={page.apps} deposit={deposit} hotlineDisplay={info.hotlineDisplay} />
          </div>
        </Container>
      </section>

      {page.faq.length > 0 && (
        <section className="py-14 sm:py-20">
          <Container className="max-w-3xl space-y-6">
            <Heading eyebrow="Hỏi đáp" title="Câu hỏi thường gặp" />
            <div className="divide-y rounded-2xl border">
              {page.faq.map((q) => (
                <details key={q.title} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
                    {fill(q.title)}
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{fill(q.text)}</p>
                </details>
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  );
}

function DocList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
        {items.map((d) => (
          <li key={d} className="flex gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            {d}
          </li>
        ))}
      </ul>
    </div>
  );
}
