import type { Metadata } from "next";
import Link from "next/link";
import { Handshake } from "lucide-react";
import { couponAccess, publicPartners } from "@/lib/partners";
import { PARTNERS_PATH, partnerPath } from "@/lib/partners-shared";
import { Container, PageHero } from "../../_components/parts";
import { OfferCard } from "./offer-card";

export const metadata: Metadata = {
  title: "Đối tác & ưu đãi",
  description: "Ưu đãi từ các đối tác của Hợp tác xã Vận tải Vinaduong dành cho tài xế, xã viên và thành viên.",
  alternates: { canonical: PARTNERS_PATH },
};

export default async function PartnersPage(props: PageProps<"/doi-tac">) {
  const { ref } = await props.searchParams;
  const access = await couponAccess(ref);
  const partners = await publicPartners(access.allowed);
  const withOffers = partners.filter((p) => p.offers.length > 0);
  return (
    <>
      <PageHero
        eyebrow="Đối tác"
        title="Ưu đãi từ đối tác của HTX"
        text="Sản phẩm và dịch vụ từ các đối tác liên kết với Vinaduong. Thành viên HTX có mã giảm giá riêng; bấm Lấy ưu đãi để sang trang của đối tác."
      />
      <section className="py-10 sm:py-14">
        <Container className="space-y-12">
          {access.referrer && (
            <p className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-900">
              🤝 Bạn được <b>{access.referrer.name}</b> giới thiệu: mã ưu đãi đã được mở cho bạn.
            </p>
          )}
          {withOffers.length === 0 && (
            <p className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">Chưa có ưu đãi nào. Vui lòng quay lại sau.</p>
          )}
          {withOffers.map((p) => (
            <div key={p.id} className="space-y-4">
              <div className="flex items-center gap-3">
                {p.logoId ? (
                  // eslint-disable-next-line @next/next/no-img-element -- logo đã thu nhỏ khi tải lên
                  <img src={`/media/${p.logoId}`} alt="" className="size-12 rounded-xl border bg-white object-contain p-1" />
                ) : (
                  <span className="flex size-12 items-center justify-center rounded-xl border bg-muted">
                    <Handshake className="size-6 text-muted-foreground" />
                  </span>
                )}
                <div>
                  <h2 className="text-xl font-bold">
                    <Link href={partnerPath(p.slug)} className="hover:text-primary">
                      {p.name}
                    </Link>
                  </h2>
                  {p.description && <p className="line-clamp-1 text-sm text-muted-foreground">{p.description}</p>}
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {p.offers.map((o) => (
                  <OfferCard key={o.id} offer={o} canSeeCoupon={access.allowed} />
                ))}
              </div>
            </div>
          ))}
        </Container>
      </section>
    </>
  );
}
