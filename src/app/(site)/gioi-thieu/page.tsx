import type { Metadata } from "next";
import { Handshake, ShieldCheck, Users } from "lucide-react";
import { Container, ContactCta, PageHero, SectionHeading } from "../_components/parts";
import { services, site } from "@/lib/site/content";
import { getSiteInfo } from "@/lib/site/info";

export const metadata: Metadata = {
  title: "Giới thiệu",
  description: `Giới thiệu ${site.fullName}: lĩnh vực hoạt động, giá trị và thông tin pháp lý.`,
};

// TODO nội dung: thay bằng lịch sử, quy mô, giấy phép thật của HTX.
const values = [
  {
    icon: ShieldCheck,
    title: "Đúng quy định",
    text: "Mọi xe và thành viên đều có hồ sơ, hợp đồng rõ ràng, kinh doanh vận tải theo đúng quy định của pháp luật.",
  },
  {
    icon: Handshake,
    title: "Cùng có lợi",
    text: "Hợp tác xã hoạt động vì quyền lợi chung của các thành viên: chi phí hợp lý, thông tin minh bạch.",
  },
  {
    icon: Users,
    title: "Luôn đồng hành",
    text: "Đội ngũ văn phòng hỗ trợ thủ tục, giấy tờ và xử lý sự cố cùng tài xế, chủ xe.",
  },
];

export default async function AboutPage() {
  const info = await getSiteInfo();
  return (
    <>
      <PageHero
        eyebrow="Giới thiệu"
        title={site.fullName}
        text="Hợp tác xã vận tải tại TP.HCM, kết nối tài xế, chủ xe và doanh nghiệp để cùng kinh doanh vận tải hiệu quả, đúng quy định."
      />

      <section className="py-16 sm:py-20">
        <Container className="grid gap-10 md:grid-cols-[1fr_1.2fr] md:gap-16">
          <SectionHeading eyebrow="Chúng tôi là ai" title="Hợp tác xã của những người làm vận tải" />
          <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            <p>
              {site.fullName} được thành lập để giúp các chủ xe ô tô và tài xế kinh doanh vận tải một cách hợp pháp,
              thuận tiện. Hợp tác xã đứng ra làm thủ tục phù hiệu, quản lý hồ sơ xe và hỗ trợ thành viên trong suốt
              quá trình hoạt động.
            </p>
            <p>
              Bên cạnh đó, Vinaduong cho tài xế thuê xe để chạy dịch vụ và cung cấp xe cho doanh nghiệp có nhu cầu
              đưa đón, công tác hoặc thuê dài hạn.
            </p>
          </div>
        </Container>
      </section>

      <section className="border-y bg-muted/50 py-16 sm:py-20">
        <Container className="space-y-10">
          <SectionHeading eyebrow="Giá trị" title="Điều chúng tôi theo đuổi" />
          <ul className="grid gap-5 md:grid-cols-3">
            {values.map((v) => (
              <li key={v.title} className="rounded-2xl border bg-background p-6">
                <v.icon className="size-7 text-primary" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{v.text}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="grid gap-10 md:grid-cols-2 md:gap-16">
          <div className="space-y-4">
            <SectionHeading eyebrow="Lĩnh vực" title="Lĩnh vực hoạt động" />
            <ul className="space-y-3 text-[15px]">
              {services.map((s) => (
                <li key={s.slug} className="flex gap-3">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span>
                    <span className="font-semibold">{s.title}:</span>{" "}
                    <span className="text-muted-foreground">{s.summary}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-4">
            <SectionHeading eyebrow="Thông tin" title="Thông tin hợp tác xã" />
            <dl className="divide-y rounded-2xl border text-sm">
              {[
                ["Tên đầy đủ", site.fullName],
                ["Trụ sở", info.address],
                ["Hotline", info.hotlineDisplay],
                ...(info.workingHours ? [["Giờ làm việc", info.workingHours]] : []),
                ...(info.email ? [["Email", info.email]] : []),
                ...(info.taxCode ? [["Mã số thuế", info.taxCode]] : []),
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

      <ContactCta title="Muốn trở thành thành viên?" />
    </>
  );
}
