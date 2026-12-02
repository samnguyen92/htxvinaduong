import { Sparkles } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "AI & Model" };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="AI & Model" description="Kết nối OpenRouter và cấu hình cách bot trả lời" />
      <ComingSoon
        icon={Sparkles}
        phase="Giai đoạn 1"
        features={[
          "Nhập OpenRouter API key (được mã hoá khi lưu) kèm hướng dẫn lấy key",
          "Chọn model trả lời và model đọc ảnh từ danh sách OpenRouter",
          "Chỉnh system prompt, độ sáng tạo, tin nhắn chào, tin nhắn chuyển nhân viên",
          "Xem chi phí ước tính theo model",
        ]}
      />
    </>
  );
}
