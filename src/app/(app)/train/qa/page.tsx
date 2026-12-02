import { ListChecks } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Cặp hỏi – đáp" };

export default async function Page() {
  await requireUser();
  return (
    <>
      <PageHeader title="Cặp hỏi – đáp" description="Câu trả lời mẫu được bot ưu tiên sử dụng" />
      <ComingSoon
        icon={ListChecks}
        phase="Giai đoạn 1"
        features={[
          "Thêm, sửa, tắt các cặp hỏi – đáp",
          "Lịch sử chỉnh sửa và khôi phục phiên bản cũ",
          "Tải ảnh chụp đoạn chat mẫu để AI tách thành cặp hỏi – đáp",
          "Tìm kiếm và lọc theo nguồn (nhập tay, sửa từ chat, từ ảnh)",
        ]}
      />
    </>
  );
}
