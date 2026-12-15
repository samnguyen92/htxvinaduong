import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { loadCategoryOptions } from "../load-categories";
import { ProductEditor } from "../product-editor";

export const metadata = { title: "Thêm sản phẩm" };

export default async function NewProductPage(props: PageProps<"/website/products/new">) {
  await requireUser();
  const [categories, sp] = await Promise.all([loadCategoryOptions(), props.searchParams]);
  // Mở từ bộ lọc danh mục thì chọn sẵn danh mục đó.
  const preset = typeof sp.dm === "string" && z.uuid().safeParse(sp.dm).success ? sp.dm : null;
  return (
    <ProductEditor
      categories={categories}
      product={{
        name: "",
        slug: "",
        categoryId: categories.some((c) => c.id === preset) ? preset : null,
        price: "",
        oldPrice: "",
        summary: "",
        description: "",
        imageId: null,
        published: true,
        sortOrder: 100,
      }}
    />
  );
}
