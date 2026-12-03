import { getSiteInfo } from "@/lib/site/info";

export const metadata = { title: "Chính sách bảo mật" };

export default async function PrivacyPage() {
  const info = await getSiteInfo();
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-12 text-[15px] leading-relaxed sm:px-6 sm:py-16">
      <h1 className="text-2xl font-bold">Chính sách bảo mật</h1>
      <p>
        HTX Vận tải Vinaduong ({info.address}) sử dụng trợ lý tự động để trả lời tin nhắn của
        khách hàng trên Zalo, Facebook Messenger, Telegram và website. Trang này giải thích chúng tôi xử lý thông tin
        của bạn như thế nào.
      </p>
      <h2 className="text-lg font-semibold">Thông tin chúng tôi thu thập</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Nội dung tin nhắn bạn gửi cho chúng tôi.</li>
        <li>Tên hiển thị và ảnh đại diện mà nền tảng nhắn tin cung cấp.</li>
        <li>Số điện thoại hoặc thông tin liên hệ nếu bạn tự cung cấp trong cuộc trò chuyện.</li>
      </ul>
      <h2 className="text-lg font-semibold">Mục đích sử dụng</h2>
      <p>
        Thông tin chỉ dùng để trả lời câu hỏi, tư vấn thuê xe, hợp tác và liên hệ lại khi bạn yêu cầu. Nội dung tin
        nhắn được gửi tới nhà cung cấp mô hình AI (qua OpenRouter) để soạn câu trả lời. Chúng tôi không bán hay chia sẻ
        thông tin của bạn cho bên thứ ba vì mục đích quảng cáo.
      </p>
      <h2 className="text-lg font-semibold">Lưu trữ và xoá dữ liệu</h2>
      <p>
        Dữ liệu được lưu trên máy chủ bảo mật và chỉ nhân viên được phân quyền mới xem được. Bạn có thể yêu cầu xem hoặc
        xoá dữ liệu của mình bằng cách nhắn tin cho chúng tôi hoặc gọi hotline{" "}
        <a href={info.telHref} className="font-medium">{info.hotlineDisplay}</a>. Chúng tôi sẽ xử lý trong vòng 7 ngày làm việc.
      </p>
      <h2 className="text-lg font-semibold">Liên hệ</h2>
      <p>HTX Vận tải Vinaduong · Hotline {info.hotlineDisplay}</p>
    </div>
  );
}
