import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";

export const metadata: Metadata = { title: { absolute: "Không tìm thấy trang · HTX Vận tải Vinaduong" } };

/** Đường dẫn không khớp trang nào. */
export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center">
      <NotFoundView showLogo />
    </main>
  );
}
