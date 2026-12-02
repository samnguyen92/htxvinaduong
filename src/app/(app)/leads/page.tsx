import { UserRoundPlus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Khách tiềm năng" };

export default async function Page() {
  await requireUser();
  return (
    <>
      <PageHeader title="Khách tiềm năng" description="Thông tin bot thu thập được từ khách hàng" />
      <ComingSoon
        icon={UserRoundPlus}
        phase="Giai đoạn 3"
        features={[
          "Phiếu yêu cầu theo nhóm: tài xế thuê xe, chủ xe gia nhập, công ty thuê xe",
          "Họ tên, số điện thoại và chi tiết nhu cầu do bot hỏi",
          "Trạng thái: Mới → Đã liên hệ → Thành công / Huỷ",
          "Xuất Excel",
        ]}
      />
    </>
  );
}
