import type { Metadata } from "next";
import Link from "next/link";
import { requireActiveMember } from "@/lib/members";
import { partnerOfMember, partnerOffersForOwner } from "@/lib/partners";
import { partnerPath } from "@/lib/partners-shared";
import { Container } from "../../../_components/parts";
import { MemberHeader } from "../_parts/member-nav";
import { OwnOffers } from "./own-offers";

export const metadata: Metadata = { title: "Đối tác của tôi", robots: { index: false } };

export default async function MyPartnerPage() {
  const me = await requireActiveMember();
  const partner = await partnerOfMember(me);
  const offers = partner ? await partnerOffersForOwner(partner.id) : [];
  return (
    <>
      <MemberHeader me={me} active="partner" />
      <Container className="max-w-4xl space-y-6 py-8">
        {!partner ? (
          <section className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
            Tài khoản của bạn chưa được HTX gắn với trang đối tác. Vui lòng liên hệ HTX để được tạo trang đối tác.
          </section>
        ) : (
          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Ưu đãi của {partner.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ưu đãi mới hoặc vừa sửa sẽ hiện trên website sau khi HTX duyệt. Mã coupon chỉ hiện cho thành viên HTX và khách được thành viên
                  giới thiệu.
                </p>
              </div>
              {partner.status === "active" && (
                <Link href={partnerPath(partner.slug)} target="_blank" className="text-sm font-medium text-primary hover:underline">
                  Xem trang đối tác ↗
                </Link>
              )}
            </div>
            <div className="mt-5">
              <OwnOffers offers={offers} />
            </div>
          </section>
        )}
      </Container>
    </>
  );
}
