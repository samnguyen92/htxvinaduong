import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { ExternalLink, Package, Plus } from "lucide-react";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { formatPrice, productPath } from "@/lib/site/catalog-shared";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { CategoryManager } from "./category-manager";
import { ProductPublishedSwitch } from "./published-switch";

export const metadata = { title: "Sản phẩm website" };

const UNCATEGORIZED = "none";

export default async function ProductsAdminPage(props: PageProps<"/website/products">) {
  await requireUser();
  const sp = await props.searchParams;
  const filter = typeof sp.dm === "string" ? sp.dm : undefined;

  const [categories, rows] = await Promise.all([
    db
      .select({
        id: schema.productCategories.id,
        name: schema.productCategories.name,
        slug: schema.productCategories.slug,
        description: schema.productCategories.description,
        count: sql<number>`(select count(*)::int from ${schema.products} where ${schema.products.categoryId} = ${schema.productCategories.id})`,
      })
      .from(schema.productCategories)
      .orderBy(asc(schema.productCategories.sortOrder), asc(schema.productCategories.name)),
    db
      .select({
        id: schema.products.id,
        slug: schema.products.slug,
        name: schema.products.name,
        price: schema.products.price,
        imageId: schema.products.imageId,
        published: schema.products.published,
        categoryId: schema.products.categoryId,
        category: schema.productCategories.name,
      })
      .from(schema.products)
      .leftJoin(schema.productCategories, eq(schema.products.categoryId, schema.productCategories.id))
      .orderBy(asc(schema.productCategories.sortOrder), asc(schema.products.sortOrder), asc(schema.products.name)),
  ]);
  const shown = filter
    ? rows.filter((r) => (filter === UNCATEGORIZED ? !r.categoryId : r.categoryId === filter))
    : rows;
  const uncategorized = rows.filter((r) => !r.categoryId).length;
  const tabs = [
    { label: `Tất cả (${rows.length})`, value: undefined },
    ...categories.map((c) => ({ label: `${c.name} (${c.count})`, value: c.id })),
    ...(uncategorized ? [{ label: `Chưa phân loại (${uncategorized})`, value: UNCATEGORIZED }] : []),
  ];

  return (
    <>
      <PageHeader
        title="Sản phẩm website"
        description={
          <>
            Hiện ở mục{" "}
            <a href="/san-pham" target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
              Sản phẩm
            </a>{" "}
            và trang chủ (không hiện giá). Khách bấm &quot;Xem thêm&quot; để chat với nhân viên hoặc để lại số điện thoại. Bot tự cập nhật
            sau mỗi lần lưu.
          </>
        }
        actions={
          <Button nativeButton={false} render={<Link href={filter && filter !== UNCATEGORIZED ? `/website/products/new?dm=${filter}` : "/website/products/new"} />}>
            <Plus /> Thêm sản phẩm
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-4">
          <nav aria-label="Lọc theo danh mục" className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <Link
                key={t.label}
                href={t.value ? `/website/products?dm=${t.value}` : "/website/products"}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm",
                  t.value === filter ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>

          {shown.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-background px-6 py-14 text-center">
              <p className="font-medium">Chưa có sản phẩm nào</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Bấm &quot;Thêm sản phẩm&quot; để đăng sản phẩm lên website.</p>
            </div>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl border bg-background">
              {shown.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                  <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-white">
                    {p.imageId ? (
                      // eslint-disable-next-line @next/next/no-img-element -- ảnh tải lên từ CSDL
                      <img src={`/media/${p.imageId}`} alt="" className="size-full object-contain" />
                    ) : (
                      <Package className="size-6 text-muted-foreground/40" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/website/products/${p.id}`} className="line-clamp-1 font-medium hover:underline">
                      {p.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.category ?? "Chưa phân loại"} · {p.price != null ? `Giá nội bộ ${formatPrice(p.price)}` : "Chưa có giá nội bộ"}
                    </p>
                  </div>
                  {p.published && (
                    <a
                      href={productPath(p.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Xem trên website"
                      className="hidden text-muted-foreground hover:text-foreground sm:block"
                    >
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                  <ProductPublishedSwitch id={p.id} published={p.published} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside>
          <CategoryManager categories={categories} />
        </aside>
      </div>
    </>
  );
}
