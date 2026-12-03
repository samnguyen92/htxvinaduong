import type { Metadata } from "next";
import { Container, ContactCta, PageHero, ServiceCard } from "../_components/parts";
import { services } from "@/lib/site/content";

export const metadata: Metadata = {
  title: "Dịch vụ",
  description: "Thuê xe cho tài xế, nhận xe gia nhập hợp tác xã và cho doanh nghiệp thuê xe tại TP.HCM.",
};

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Dịch vụ"
        title="Dịch vụ của Vinaduong"
        text="Ba nhóm dịch vụ dành cho tài xế, chủ xe và doanh nghiệp. Chọn dịch vụ phù hợp để xem điều kiện, thủ tục và câu hỏi thường gặp."
      />
      <section className="py-16 sm:py-20">
        <Container className="grid gap-5 md:grid-cols-3">
          {services.map((s) => (
            <ServiceCard key={s.slug} service={s} />
          ))}
        </Container>
      </section>
      <ContactCta />
    </>
  );
}
