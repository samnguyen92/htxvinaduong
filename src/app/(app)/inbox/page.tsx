import { MessagesSquare } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Hộp thư" };

export default async function Page() {
  await requireUser();
  return (
    <>
      <PageHeader title="Hộp thư" description="Tất cả hội thoại từ Zalo, Messenger, Telegram và website" />
      <ComingSoon
        icon={MessagesSquare}
        phase="Giai đoạn 3"
        features={[
          "Hộp thư chung cho mọi kênh, lọc theo trạng thái và nhóm khách",
          "Nhân viên nhận hội thoại và trả lời trực tiếp",
          "Bật/tắt bot cho từng hội thoại; bot tự chuyển cho người khi cần",
          "Sửa câu trả lời của bot ngay trong hội thoại và lưu thành cặp mẫu",
        ]}
      />
    </>
  );
}
