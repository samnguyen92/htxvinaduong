import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, MessageCircle, Package, Phone } from "lucide-react";
import { ChatAboutProduct } from "../../../_components/chat-about-product";
import { getWebWidgetKey } from "../../../_components/chat-widget";
import { Container, ContactCta, ProductCardView } from "../../../_components/parts";
import { ContactForm } from "../../../_components/contact-form";
import { Markdown } from "@/components/markdown";
import { getPublishedProduct, relatedProducts } from "@/lib/site/catalog";
import { PRODUCTS_PATH, productCategoryPath, productPath } from "@/lib/site/catalog-shared";
import { getContactForm } from "@/lib/site/contact-form";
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
  const description = p.summary ?? `${p.name} tại Hợp tác xã Vận tải Vinaduong. Chat với nhân viên để được tư vấn và báo giá.`;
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
  const [related, info, widgetKey, form] = await Promise.all([
    relatedProducts(p),
    getSiteInfo("vi"),
    getWebWidgetKey(),
    getContactForm("vi", "product"),
  ]);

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
                {p.summary && <p className="mt-3 leading-relaxed text-muted-foreground">{p.summary}</p>}
              </div>
              <div className="space-y-3 rounded-2xl bg-muted/60 p-4">
                <p className="text-sm text-muted-foreground">
                  Giá và tình trạng hàng thay đổi theo từng thời điểm. Chat với nhân viên để được báo giá và tư vấn đúng loại cho xe của bạn.
                </p>
                <ChatAboutProduct
                  productName={p.name}
                  productPath={productPath(p.slug)}
                  zaloUrl={info.zaloUrl}
                  hasChat={Boolean(widgetKey)}
                  className="w-full sm:w-auto"
                />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={info.telHref}
                    className="inline-flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
                  >
                    <Phone className="size-4" /> Gọi {info.hotlineDisplay}
                  </a>
                  {info.zaloUrl && (
                    <a
                      href={info.zaloUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
                    >
                      <MessageCircle className="size-4" /> Nhắn Zalo
                    </a>
                  )}
                </div>
              </div>
              {p.description.trim() && (
                <div className="border-t pt-5">
                  <Markdown>{p.description}</Markdown>
                </div>
              )}
            </div>

            <aside>
              <div id="dang-ky-tu-van" className="scroll-mt-24 rounded-2xl border bg-card p-6 shadow-sm">
                <h2 className="text-lg font-bold">{form.title}</h2>
                <p className="mt-1 mb-5 text-sm leading-relaxed text-muted-foreground">{form.text}</p>
                <ContactForm
                  lang="vi"
                  config={form}
                  placement="product"
                  compact
                  product={p.slug}
                  need="other"
                  hotlineDisplay={info.hotlineDisplay}
                />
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
