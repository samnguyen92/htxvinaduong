import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { loadCategoryOptions } from "../load-categories";
import { ProductEditor } from "../product-editor";

export const metadata = { title: "Sửa sản phẩm" };

export default async function EditProductPage(props: PageProps<"/website/products/[id]">) {
  await requireUser();
  const { id } = await props.params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [p, categories] = await Promise.all([
    db.query.products.findFirst({ where: eq(schema.products.id, id) }),
    loadCategoryOptions(),
  ]);
  if (!p) notFound();
  return (
    <ProductEditor
      key={p.id}
      categories={categories}
      product={{
        id: p.id,
        name: p.name,
        slug: p.slug,
        categoryId: p.categoryId,
        price: p.price == null ? "" : String(p.price),
        oldPrice: p.oldPrice == null ? "" : String(p.oldPrice),
        summary: p.summary ?? "",
        description: p.description,
        imageId: p.imageId,
        published: p.published,
        sortOrder: p.sortOrder,
      }}
    />
  );
}
