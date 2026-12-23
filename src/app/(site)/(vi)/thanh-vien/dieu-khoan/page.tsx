import type { Metadata } from "next";
import { Markdown } from "@/components/markdown";
import { Container, PageHero } from "../../../_components/parts";

export const metadata: Metadata = { title: "Điều khoản chương trình thành viên", robots: { index: false } };

// Nội dung mẫu: HTX cần đọc lại và điều chỉnh theo chính sách thực tế trước khi áp dụng.
const TERMS = `
## 1. Ai được tham gia
Tài xế, xã viên, cộng tác viên và đối tác của HTX Vận tải Vinaduong. Tài khoản chỉ dùng được sau khi quản trị viên duyệt. HTX có quyền từ chối hoặc khoá tài khoản vi phạm điều khoản.

## 2. Cách tính hoa hồng giới thiệu
- Mỗi thành viên có **một mã giới thiệu** và link riêng. Khách bấm link rồi đăng ký tư vấn trên website trong vòng **30 ngày** được ghi nhận cho thành viên có link được bấm **sau cùng**.
- Hoa hồng = **% × giá trị đơn** khi đơn được chốt thành công. Với dịch vụ thuê xe dài hạn, giá trị đơn là **tiền thuê tháng đầu**.
- % của từng dịch vụ, sản phẩm được công bố trong khu vực thành viên và có thể thay đổi; khoản hoa hồng đã ghi nhận giữ nguyên % lúc ghi nhận.
- Chỉ **một cấp giới thiệu**: thành viên chỉ nhận hoa hồng từ khách mình trực tiếp giới thiệu.
- Không tính hoa hồng khi thành viên tự giới thiệu chính mình, khi khách đã là khách của HTX trước đó, hoặc khi đơn bị huỷ, hoàn trả.

## 3. Duyệt và chi trả
- Hoa hồng ở trạng thái **Chờ duyệt** cho tới khi HTX xác nhận đơn hoàn tất, sau đó chuyển **Đã duyệt** và được chi trả theo đợt (dự kiến hằng tháng) vào tài khoản ngân hàng thành viên khai báo.
- Thành viên cần khai báo đúng họ tên, CCCD / mã số thuế và tài khoản ngân hàng. HTX khấu trừ thuế thu nhập cá nhân theo quy định trước khi chi trả.

## 4. Thông tin cá nhân
HTX dùng thông tin của thành viên để liên hệ, xác minh và chi trả hoa hồng; không bán hay chia sẻ cho bên khác ngoài mục đích này. Thông tin khách được giới thiệu chỉ hiển thị dạng rút gọn cho thành viên.

## 5. Hành vi bị cấm
Đưa thông tin sai về dịch vụ, giá; quảng cáo gây hiểu nhầm là nhân viên HTX; spam; tạo khách ảo. Vi phạm có thể bị huỷ hoa hồng và khoá tài khoản.
`;

export default function Page() {
  return (
    <>
      <PageHero eyebrow="Thành viên" title="Điều khoản chương trình thành viên" />
      <section className="py-10 sm:py-14">
        <Container className="max-w-3xl">
          <Markdown>{TERMS}</Markdown>
        </Container>
      </section>
    </>
  );
}
