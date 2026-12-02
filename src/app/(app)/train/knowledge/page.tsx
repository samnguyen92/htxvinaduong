import { BookOpen } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Tài liệu" };

export default async function Page() {
  await requireUser();
  return (
    <>
      <PageHeader title="Tài liệu" description="Kiến thức để bot tra cứu khi trả lời" />
      <ComingSoon
        icon={BookOpen}
        phase="Giai đoạn 1"
        features={[
          "Tải lên PDF, DOCX, TXT hoặc nhập link website",
          "Tự động cắt nhỏ và tạo chỉ mục tìm kiếm",
          "Xem trạng thái xử lý từng tài liệu",
          "Xoá hoặc cập nhật lại tài liệu",
        ]}
      />
    </>
  );
}
