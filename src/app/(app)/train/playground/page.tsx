import { Bot } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Chat thử" };

export default async function Page() {
  await requireUser();
  return (
    <>
      <PageHeader title="Chat thử" description="Trò chuyện với bot và sửa các câu trả lời chưa đúng" />
      <ComingSoon
        icon={Bot}
        phase="Giai đoạn 1"
        features={[
          "Chat với bot giống như khách hàng",
          "Xem bot dựa vào tài liệu hoặc cặp mẫu nào để trả lời",
          "Nút Sửa câu trả lời: lưu thành cặp mẫu, bot áp dụng ngay",
          "Nút Thử lại để kiểm tra sau khi sửa",
        ]}
      />
    </>
  );
}
