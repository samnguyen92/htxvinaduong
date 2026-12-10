import type { Metadata } from "next";
import { HomeView, homeMetadata } from "../_views/home";

// Trang chủ được tạo sẵn và làm mới mỗi giờ; đăng/sửa tin sẽ làm mới ngay (revalidatePath).
export const revalidate = 3600;

/** Trang chủ công khai. Thẻ xác thực Zalo phải nằm ở đây (Zalo kiểm tra trang gốc của tên miền). */
export function generateMetadata(): Metadata {
  const zalo = process.env.ZALO_SITE_VERIFICATION?.trim();
  return { ...homeMetadata("vi"), other: zalo ? { "zalo-platform-site-verification": zalo } : undefined };
}

export default function HomePage() {
  return <HomeView lang="vi" />;
}
