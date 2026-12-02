import type { NextConfig } from "next";

// Ứng dụng quản trị nội bộ: hầu hết trang phụ thuộc phiên đăng nhập nên
// không bật Cache Components để giữ mô hình render động đơn giản.
const nextConfig: NextConfig = {
  serverExternalPackages: ["postgres", "bcryptjs"],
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
