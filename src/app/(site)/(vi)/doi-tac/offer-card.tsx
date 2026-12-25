"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Lock, TicketPercent } from "lucide-react";
import type { OfferView } from "@/lib/partners";
import { formatDate } from "@/lib/member-services-shared";
import { offerGoPath, partnerPath } from "@/lib/partners-shared";

/** Thẻ ưu đãi: mã coupon chỉ có trong dữ liệu khi khách được xem (thành viên / khách được giới thiệu). */
export function OfferCard({ offer, showPartner, canSeeCoupon }: { offer: OfferView; showPartner?: boolean; canSeeCoupon: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (!offer.couponCode) return;
    try {
      await navigator.clipboard.writeText(offer.couponCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Mã ưu đãi:", offer.couponCode);
    }
  }
  return (
    <article id={`uu-dai-${offer.id}`} className="flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border bg-card">
      {offer.imageId && (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
        <img src={`/media/${offer.imageId}`} alt="" loading="lazy" className="aspect-[16/9] w-full bg-white object-cover" />
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        {showPartner && (
          <Link href={partnerPath(offer.partnerSlug)} className="text-xs font-semibold tracking-wide text-primary uppercase hover:underline">
            {offer.partnerName}
          </Link>
        )}
        {offer.discountText && (
          <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
            <TicketPercent className="size-4" /> {offer.discountText}
          </p>
        )}
        <h3 className="text-lg leading-snug font-bold">{offer.title}</h3>
        {offer.description && <p className="text-sm whitespace-pre-line text-muted-foreground">{offer.description}</p>}
        {offer.validTo && <p className="text-xs text-muted-foreground">Hạn đến {formatDate(offer.validTo)}</p>}
        <div className="mt-auto space-y-2 pt-3">
          {offer.hasCoupon &&
            (canSeeCoupon && offer.couponCode ? (
              <button
                type="button"
                onClick={copy}
                className="flex w-full items-center justify-between gap-2 rounded-xl border-2 border-dashed border-primary/40 px-4 py-2.5 text-left"
              >
                <span>
                  <span className="block text-xs text-muted-foreground">Mã ưu đãi</span>
                  <span className="font-mono text-lg font-bold tracking-wider" data-coupon>
                    {offer.couponCode}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Đã chép" : "Chép mã"}
                </span>
              </button>
            ) : (
              <Link
                href="/thanh-vien/dang-ky"
                className="flex items-center gap-2 rounded-xl border border-dashed px-4 py-2.5 text-sm text-muted-foreground hover:bg-muted"
              >
                <Lock className="size-4 shrink-0" /> Có mã ưu đãi dành cho thành viên. <b className="text-primary">Đăng ký thành viên</b>
              </Link>
            ))}
          <a
            href={offerGoPath(offer.id)}
            target="_blank"
            rel="noopener nofollow"
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Lấy ưu đãi tại {offer.partnerName} <ExternalLink className="size-4" />
          </a>
        </div>
      </div>
    </article>
  );
}
