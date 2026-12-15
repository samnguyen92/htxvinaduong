import "server-only";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { syncCatalogKnowledge } from "./catalog-knowledge";

/**
 * Sau khi sửa dịch vụ / sản phẩm: làm mới toàn bộ website (menu ở mọi trang đều có dịch vụ và danh mục)
 * rồi cập nhật kiến thức của bot sau khi đã trả lời người dùng.
 */
export function afterCatalogChange(userId: string) {
  revalidatePath("/", "layout");
  after(() => syncCatalogKnowledge(userId));
}
