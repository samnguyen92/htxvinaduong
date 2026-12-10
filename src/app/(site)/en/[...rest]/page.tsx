import { notFound } from "next/navigation";

/** Đường dẫn /en/... không tồn tại: hiện trang 404 tiếng Anh (en/not-found.tsx) trong khung website. */
export default function EnCatchAll() {
  notFound();
}
