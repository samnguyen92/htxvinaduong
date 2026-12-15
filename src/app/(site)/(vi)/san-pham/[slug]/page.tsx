import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, MessageCircle, Package, Phone } from "lucide-react";
import { Container, ContactCta, ProductCardView } from "../../../_components/parts";
import { ContactForm } from "../../../_components/contact-form";
import { Markdown } from "@/components/markdown";
import { getPublishedProduct, relatedProducts } from "@/lib/site/catalog";
import { formatPrice, PRODUCTS_PATH, productCategoryPath, productPath } from "@/lib/site/catalog-shared";
import { getSiteInfo } from "@/lib/site/info";

// Sản phẩm được tạo khi có người xem lần đầu rồi lưu cache; sửa sản phẩm sẽ làm mới ngay (revalidatePath).
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

const load = cache(getPublishedProduct);

export async function generateMetadata(props: PageProps<"/san-pham/[slug]">): Promise<Metadata> {
  const p = await load((await props.params).slug);
  if (!p) return {};
  const price = formatPrice(p.price);
  const description = p.summary ?? `${p.name}${price ? ` – giá ${price}` : ""} tại Hợp tác xã Vận tải Vinaduong.`;
  return {
    title: p.name,
    description,
    alternates: { canonical: productPath(p.slug) },
    openGraph: { title: p.name, description, images: [p.imageUrl ?? "/brand/og.png"] },
  };
}

export default async function ProductPage(props: PageProps<"/san-pham/[slug]">) {
  const p = await load((await props.params).slug);
  if (!p) notFound();
  const [related, info] = await Promise.all([relatedProducts(p), getSiteInfo("vi")]);
  const price = formatPrice(p.price);

  return (
    <>
      <section className="py-8 sm:py-12">
        <Container className="space-y-6">
          <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <Link href={PRODUCTS_PATH} className="inline-flex items-center gap-1.5 hover:text-foreground">
              <ArrowLeft className="size-4" /> Sản phẩm
            </Link>
            {p.category && (
              <>
                <span aria-hidden>/</span>
                <Link href={productCategoryPath(p.category.slug)} className="hover:text-foreground">
                  {p.category.name}
                </Link>
              </>
            )}
          </nav>

          <div className="grid gap-8 lg:grid-cols-[1fr_1fr_20rem] lg:gap-10">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border bg-white p-6">
              {p.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- ảnh đã thu nhỏ khi tải lên
                <img src={p.imageUrl} alt={p.name} className="size-full object-contain" />
              ) : (
                <Package className="size-24 text-muted-foreground/30" aria-hidden />
              )}
            </div>

            <div className="min-w-0 space-y-5">
              <div>
                {p.category && <p className="text-sm font-semibold tracking-wide text-primary uppercase">{p.category.name}</p>}
                <h1 className="mt-1 text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">{p.name}</h1>
                <p className="mt-3 text-2xl font-bold text-red-600">
                  {price ?? "Liên hệ"}
                  {price && p.oldPrice && p.oldPrice > (p.price ?? 0) && (
                    <span className="ml-3 text-base font-normal text-muted-foreground line-through">{formatPrice(p.oldPrice)}</span>
                  )}
                </p>
                {p.summary && <p className="mt-3 leading-relaxed text-muted-foreground">{p.summary}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={info.telHref}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Phone className="size-4" /> Gọi đặt mua {info.hotlineDisplay}
                </a>
                {info.zaloUrl && (
                  <a
                    href={info.zaloUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
                  >
                    <MessageCircle className="size-4" /> Nhắn Zalo
                  </a>
                )}
              </div>
              {p.description.trim() && (
                <div className="border-t pt-5">
                  <Markdown>{p.description}</Markdown>
                </div>
              )}
            </div>

            <aside>
              <div className="rounded-2xl border bg-card p-6 shadow-sm">
                <h2 className="text-lg font-bold">Đăng ký tư vấn</h2>
                <p className="mt-1 mb-5 text-sm leading-relaxed text-muted-foreground">
                  Để lại số điện thoại, nhân viên gọi lại báo giá, tình trạng hàng và hẹn lắp đặt.
                </p>
                <ContactForm lang="vi" compact product={p.slug} need="other" hotlineDisplay={info.hotlineDisplay} />
              </div>
            </aside>
          </div>
        </Container>
      </section>

      {related.length > 0 && (
        <section className="border-t bg-muted/50 py-12 sm:py-16">
          <Container className="space-y-6">
            <h2 className="text-xl font-bold">Sản phẩm liên quan</h2>
            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {related.map((r) => (
                <ProductCardView key={r.id} product={r} />
              ))}
            </div>
          </Container>
        </section>
      )}

      <ContactCta lang="vi" />
    </>
  );
}
