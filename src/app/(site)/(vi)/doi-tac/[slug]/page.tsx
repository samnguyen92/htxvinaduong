import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, Handshake } from "lucide-react";
import { couponAccess, publicPartner } from "@/lib/partners";
import { partnerPath } from "@/lib/partners-shared";
import { Container } from "../../../_components/parts";
import { OfferCard } from "../offer-card";

export async function generateMetadata(props: PageProps<"/doi-tac/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const p = await publicPartner(slug, false);
  if (!p) return { title: "Không tìm thấy đối tác" };
  return {
    title: `${p.name} – Đối tác & ưu đãi`,
    description: p.description?.slice(0, 160) ?? `Ưu đãi từ ${p.name} dành cho thành viên HTX Vận tải Vinaduong.`,
    alternates: { canonical: partnerPath(p.slug) },
  };
}

export default async function PartnerPage(props: PageProps<"/doi-tac/[slug]">) {
  const [{ slug }, { ref }] = await Promise.all([props.params, props.searchParams]);
  const access = await couponAccess(ref);
  const p = await publicPartner(slug, access.allowed);
  if (!p) notFound();
  return (
    <>
      <section className="border-b bg-muted/50">
        <Container className="flex flex-wrap items-center gap-5 py-10">
          {p.logoId ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo đã thu nhỏ khi tải lên
            <img src={`/media/${p.logoId}`} alt="" className="size-20 rounded-2xl border bg-white object-contain p-2" />
          ) : (
            <span className="flex size-20 items-center justify-center rounded-2xl border bg-background">
              <Handshake className="size-9 text-muted-foreground" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">Đối tác của Vinaduong</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">{p.name}</h1>
            {p.website && (
              <a href={p.website} target="_blank" rel="noopener nofollow" className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
                {new URL(p.website).hostname} <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </Container>
      </section>
      <section className="py-10 sm:py-14">
        <Container className="space-y-8">
          {p.description && <p className="max-w-3xl whitespace-pre-line text-muted-foreground">{p.description}</p>}
          {access.referrer && (
            <p className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-900">
              🤝 Bạn được <b>{access.referrer.name}</b> giới thiệu: mã ưu đãi đã được mở cho bạn.
            </p>
          )}
          {p.offers.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">Đối tác này hiện chưa có ưu đãi.</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {p.offers.map((o) => (
                <OfferCard key={o.id} offer={o} canSeeCoupon={access.allowed} />
              ))}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
