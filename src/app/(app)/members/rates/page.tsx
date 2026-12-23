import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getReferralSettings } from "@/lib/members";
import { PageHeader } from "@/components/page-header";
import { RatesForm } from "./rates-form";

export const metadata = { title: "% hoa hồng" };

export default async function Page() {
  await requireAdmin();
  const [settings, services, products] = await Promise.all([
    getReferralSettings(),
    db
      .select({
        id: schema.siteServices.id,
        content: schema.siteServices.content,
        rate: schema.siteServices.commissionRate,
        published: schema.siteServices.published,
      })
      .from(schema.siteServices)
      .orderBy(asc(schema.siteServices.sortOrder), asc(schema.siteServices.createdAt)),
    db
      .select({
        id: schema.products.id,
        name: schema.products.name,
        price: schema.products.price,
        rate: schema.products.commissionRate,
        published: schema.products.published,
        category: schema.productCategories.name,
      })
      .from(schema.products)
      .leftJoin(schema.productCategories, eq(schema.products.categoryId, schema.productCategories.id))
      .orderBy(asc(schema.productCategories.sortOrder), asc(schema.products.sortOrder), asc(schema.products.name)),
  ]);
  return (
    <>
      <PageHeader
        title="% hoa hồng giới thiệu"
        description="Hoa hồng = % × giá trị đơn khi khách được giới thiệu chốt thành công (thuê xe dài hạn: tiền tháng đầu). Đổi % chỉ áp dụng cho khoản ghi nhận sau đó."
      />
      <RatesForm
        defaultRate={settings.defaultRate}
        services={services.map((s) => ({ id: s.id, name: s.content.vi.title, hidden: !s.published, rate: s.rate }))}
        products={products.map((p) => ({ id: p.id, name: p.name, hidden: !p.published, rate: p.rate, sub: p.category, price: p.price }))}
      />
    </>
  );
}
