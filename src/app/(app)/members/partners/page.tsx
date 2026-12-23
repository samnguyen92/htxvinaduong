import { requireAdmin } from "@/lib/auth";
import { getReferralSettings } from "@/lib/members";
import { OfferFilter, adminOffers, adminPartners, offerCounts, partnerMemberOptions } from "@/lib/partners";
import { PageHeader } from "@/components/page-header";
import { PartnersAdmin } from "./partners-admin";

export const metadata = { title: "Đối tác & ưu đãi" };

export default async function Page(props: PageProps<"/members/partners">) {
  await requireAdmin();
  const sp = await props.searchParams;
  const filter = OfferFilter.parse({ status: sp.status ?? "all", partner: typeof sp.partner === "string" ? sp.partner : undefined });
  const [partners, offers, counts, partnerMembers, referral] = await Promise.all([
    adminPartners(),
    adminOffers(filter),
    offerCounts(),
    partnerMemberOptions(),
    getReferralSettings(),
  ]);
  return (
    <>
      <PageHeader
        title="Đối tác & ưu đãi"
        description="Đối tác hiện ở trang /doi-tac trên website. Mã coupon chỉ hiện cho thành viên và khách được thành viên giới thiệu. Đối tác có tài khoản thành viên tự gửi ưu đãi, ưu đãi chờ duyệt ở đây."
      />
      <PartnersAdmin
        partners={partners}
        offers={offers}
        filter={filter}
        counts={counts}
        partnerMembers={partnerMembers}
        defaultRate={referral.defaultRate}
      />
    </>
  );
}
