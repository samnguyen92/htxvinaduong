import { Cable } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Kênh kết nối" };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Kênh kết nối" description="Kết nối bot với Zalo OA, Facebook Messenger, Telegram và website" />
      <ComingSoon
        icon={Cable}
        phase="Giai đoạn 2"
        features={[
          "Telegram Bot và widget chat nhúng website",
          "Facebook Messenger (Fanpage)",
          "Zalo Official Account, tự làm mới access token",
          "Hướng dẫn từng bước lấy App ID/Secret/Token và nút Kiểm tra kết nối",
        ]}
      />
    </>
  );
}
