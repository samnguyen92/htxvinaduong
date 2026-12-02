import Link from "next/link";
import { TriangleAlert } from "lucide-react";

export function NotConfiguredBanner({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <p>
        Chưa kết nối OpenRouter nên bot chưa thể trả lời hay tạo chỉ mục tài liệu.{" "}
        {isAdmin ? (
          <Link href="/settings/ai" className="font-medium underline underline-offset-2">
            Nhập API key ngay
          </Link>
        ) : (
          "Vui lòng báo quản trị viên nhập API key."
        )}
      </p>
    </div>
  );
}
