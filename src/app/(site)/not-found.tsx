import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";

export const metadata: Metadata = { title: { absolute: "Không tìm thấy trang · HTX Vận tải Vinaduong" } };

/** Bài viết / dịch vụ không tồn tại: hiện trong khung website (có menu, chân trang). */
export default function SiteNotFound() {
  return <NotFoundView />;
}
