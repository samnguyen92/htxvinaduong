import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { Container, ContactCta, PageHero, ProductCardView } from "../../_components/parts";
import { getProductCategories, listProducts } from "@/lib/site/catalog";
import { PRODUCTS_PATH, productCategoryPath } from "@/lib/site/catalog-shared";

export async function generateMetadata(props: PageProps<"/san-pham">): Promise<Metadata> {
  const category = await findCategory(await props.searchParams);
  return {
    title: category ? `${category.name} – Sản phẩm` : "Sản phẩm",
    description:
      category?.description ??
      "Dầu nhớt, phụ kiện xe và thiết bị định vị hợp chuẩn tại Hợp tác xã Vận tải Vinaduong, TP.HCM. Tư vấn và lắp đặt tại văn phòng.",
    alternates: { canonical: category ? productCategoryPath(category.slug) : PRODUCTS_PATH },
  };
}

async function findCategory(searchParams: Record<string, string | string[] | undefined>) {
  const slug = searchParams["danh-muc"];
  if (typeof slug !== "string") return undefined;
  return (await getProductCategories()).find((c) => c.slug === slug);
}

export default async function ProductsPage(props: PageProps<"/san-pham">) {
  const [categories, category] = await Promise.all([getProductCategories(), findCategory(await props.searchParams)]);
  const products = await listProducts(category?.id);
  const tabs = [{ label: "Tất cả", href: PRODUCTS_PATH, active: !category }].concat(
    categories.map((c) => ({ label: c.name, href: c.href, active: c.id === category?.id })),
  );

  return (
    <>
      <PageHero
        eyebrow="Sản phẩm"
        title={category?.name ?? "Sản phẩm cho xe kinh doanh vận tải"}
        text={
          category?.description ??
          "Dầu nhớt, phụ kiện và thiết bị định vị hợp chuẩn. Bấm vào sản phẩm để xem chi tiết và đăng ký tư vấn, nhân viên sẽ gọi lại báo giá và hẹn lắp đặt."
        }
      />
      <section className="py-10 sm:py-14">
        <Container className="space-y-8">
          {categories.length > 0 && (
            <nav aria-label="Danh mục sản phẩm" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {tabs.map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={tab.active ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                    tab.active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          )}

          {products.length === 0 ? (
            <div className="rounded-2xl border border-dashed px-6 py-16 text-center text-muted-foreground">
              {category ? "Danh mục này chưa có sản phẩm." : "Chưa có sản phẩm nào."} Vui lòng gọi hotline để được tư vấn.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
              {products.map((p) => (
                <ProductCardView key={p.id} product={p} />
              ))}
            </div>
          )}
        </Container>
      </section>
      <ContactCta lang="vi" />
    </>
  );
}
