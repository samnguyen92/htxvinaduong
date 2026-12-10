import type { NextConfig } from "next";

// Ứng dụng quản trị nội bộ: hầu hết trang phụ thuộc phiên đăng nhập nên
// không bật Cache Components để giữ mô hình render động đơn giản.
// Hostinger tự bật output "standalone" khi build; dùng `npm run build:standalone` để thử giống hệt trên máy.
// Trên Vercel không cần đặt output.
const nextConfig: NextConfig = {
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  // Không dùng Image Optimization của Vercel (gói Hobby giới hạn 5.000 lượt chuyển đổi/tháng):
  // logo đã được làm sẵn bản WebP đúng cỡ trong public/brand, ảnh bài viết được thu nhỏ khi tải lên.
  images: { unoptimized: true },
  serverExternalPackages: ["postgres", "bcryptjs", "unpdf", "mammoth"],
  experimental: {
    // Cho phép tải tài liệu / ảnh chụp đoạn chat qua Server Action.
    // Lưu ý: Vercel giới hạn thân request 4,5 MB bất kể giá trị này.
    serverActions: { bodySizeLimit: "15mb" },
  },
  async headers() {
    return [
      {
        // Service worker nhận thông báo đẩy: luôn lấy bản mới nhất.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
