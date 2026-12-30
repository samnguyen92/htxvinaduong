import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  Award,
  BadgePercent,
  Car,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  LifeBuoy,
  Phone,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getSiteInfo } from "@/lib/site/info";
import { loadDriverPage } from "@/lib/site/driver-page";
import { DRIVER_PAGE_PATH, fillDeposit, formatVndAmount } from "@/lib/site/driver-page-shared";
import { Container, SectionHeading } from "../../_components/parts";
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

export default async function DriverSignupPage() {
  const [page, info] = await Promise.all([loadDriverPage(), getSiteInfo("vi")]);
  if (!page.enabled) notFound();
  const fill = (s: string) => fillDeposit(s, page.deposit);
  const deposit = page.deposit > 0 ? formatVndAmount(page.deposit) : null;

  return (
    <>
      <section className="border-b bg-gradient-to-b from-primary/[0.07] to-muted/40">
        <Container className="grid gap-8 py-12 sm:py-16 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <p className="mb-3 text-sm font-semibold tracking-wide text-primary uppercase">Tuyển tài xế</p>
            <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-4xl">{page.heroTitle}</h1>
            {page.heroText && <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{fill(page.heroText)}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#dang-ky"
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Đăng ký ngay
              </a>
              <a href={info.telHref} className="inline-flex items-center gap-2 rounded-full border bg-background px-6 py-3 text-sm font-semibold hover:bg-muted">
                <Phone className="size-4" /> {info.hotlineDisplay}
              </a>
            </div>
          </div>
          <ul className="grid gap-2.5 rounded-2xl border bg-background p-5 text-sm shadow-sm">
            {page.advantages.slice(0, 4).map((a) => (
              <li key={a.title} className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="font-medium">{fill(a.title)}</span>
              </li>
            ))}
            {deposit && (
              <li className="flex gap-2.5 border-t pt-2.5">
                <Wallet className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  Đặt cọc cho HTX: <b>{deposit}</b>
                </span>
              </li>
            )}
          </ul>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="space-y-8">
          <SectionHeading eyebrow="Vì sao chọn Vinaduong" title="Chạy xe yên tâm cùng hợp tác xã" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {page.advantages.map((a, i) => {
              const Icon = ICONS[i % ICONS.length]!;
              return (
                <div key={a.title} className="rounded-2xl border bg-card p-5">
                  <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-semibold">{fill(a.title)}</h3>
                  {a.text && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{fill(a.text)}</p>}
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {page.steps.length > 0 && (
        <section className="border-y bg-muted/40 py-12 sm:py-16">
          <Container className="space-y-8">
            <SectionHeading eyebrow="Quy trình" title="Các bước đăng ký" />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {page.steps.map((s, i) => (
                <li key={s.title} className="rounded-2xl border bg-background p-5">
                  <span className="mb-3 flex size-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <h3 className="font-semibold">{fill(s.title)}</h3>
                  {s.text && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{fill(s.text)}</p>}
                </li>
              ))}
            </ol>
          </Container>
        </section>
      )}

      <section className="py-12 sm:py-16" id="ho-so">
        <Container className="space-y-8">
          <SectionHeading
            eyebrow="Chuẩn bị"
            title="Hồ sơ cần chuẩn bị"
            text="Mang bản gốc để đối chiếu. Nhân viên HTX sẽ kiểm tra và hướng dẫn bổ sung nếu thiếu."
          />
          <div className="grid gap-4 lg:grid-cols-3">
            <DocList title="Giấy tờ tài xế" items={page.driverDocs} />
            {page.carDocs.length > 0 && <DocList title="Giấy tờ xe (nếu có xe riêng)" items={page.carDocs} />}
            {deposit && (
              <div className="rounded-2xl border-2 border-primary/30 bg-primary/[0.04] p-5">
                <h3 className="flex items-center gap-2 font-semibold">
                  <Wallet className="size-5 text-primary" /> Đặt cọc cho hợp tác xã
                </h3>
                <p className="mt-3 text-3xl font-bold text-primary">{deposit}</p>
                {page.depositNote && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{fill(page.depositNote)}</p>}
              </div>
            )}
          </div>
        </Container>
      </section>

      <section id="dang-ky" className="scroll-mt-20 border-y bg-muted/40 py-12 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
          <div className="space-y-4">
            <SectionHeading eyebrow="Đăng ký" title="Để lại thông tin, HTX gọi lại tư vấn" />
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              Điền form, nhân viên sẽ gọi lại trong giờ làm việc ({info.workingHours}) để tư vấn và hẹn ngày nộp hồ sơ.
            </p>
            <p className="text-[15px]">
              Cần gấp? Gọi{" "}
              <a href={info.telHref} className="font-semibold text-primary">
                {info.hotlineDisplay}
              </a>
              {info.zaloUrl && (
                <>
                  {" "}
                  hoặc{" "}
                  <a href={info.zaloUrl} target="_blank" rel="noopener" className="font-semibold text-primary">
                    nhắn Zalo
                  </a>
                </>
              )}
              .
            </p>
            <p className="text-sm text-muted-foreground">Văn phòng: {info.address}</p>
          </div>
          <div className="rounded-2xl border bg-background p-5 shadow-sm sm:p-6">
            <DriverSignupForm apps={page.apps} deposit={deposit} hotlineDisplay={info.hotlineDisplay} />
          </div>
        </Container>
      </section>

      {page.faq.length > 0 && (
        <section className="py-12 sm:py-16">
          <Container className="max-w-3xl space-y-6">
            <SectionHeading eyebrow="Hỏi đáp" title="Câu hỏi thường gặp" />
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
      <h3 className="flex items-center gap-2 font-semibold">
        <FileText className="size-5 text-primary" /> {title}
      </h3>
      <ul className="mt-3 space-y-2 text-sm">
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
