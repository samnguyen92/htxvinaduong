import type { Metadata } from "next";
import type { Lang } from "@/lib/lang";
import { alternates } from "@/lib/site/i18n";
import { getSiteInfo } from "@/lib/site/info";

export function privacyMetadata(lang: Lang): Metadata {
  return { title: lang === "en" ? "Privacy policy" : "Chính sách bảo mật", alternates: alternates(lang, "privacy") };
}

export async function PrivacyView({ lang }: { lang: Lang }) {
  const info = await getSiteInfo(lang);
  const tel = (
    <a href={info.telHref} className="font-medium">
      {info.hotlineDisplay}
    </a>
  );
  const wrap = "mx-auto max-w-2xl space-y-5 px-4 py-12 text-[15px] leading-relaxed sm:px-6 sm:py-16";

  if (lang === "en") {
    return (
      <div className={wrap}>
        <h1 className="text-2xl font-bold">Privacy policy</h1>
        <p>
          Vinaduong Transport Cooperative ({info.address}) uses an automated assistant to reply to customer messages on
          Zalo, Facebook Messenger, Telegram and this website. This page explains how we handle your information.
        </p>
        <h2 className="text-lg font-semibold">Information we collect</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>The content of the messages you send us.</li>
          <li>The display name and profile picture provided by the messaging platform.</li>
          <li>Your phone number or other contact details if you share them in the conversation or in our forms.</li>
          <li>
            Visit statistics for this website: pages viewed, time on page, the referring site, device type and approximate
            city. We do not store your IP address; your browser keeps a random visitor code (localStorage) so we can count
            returning visits.
          </li>
        </ul>
        <h2 className="text-lg font-semibold">How we use it</h2>
        <p>
          We only use your information to answer your questions, advise you on car rental and membership, and contact
          you when you ask us to. Message content is sent to an AI model provider (via OpenRouter) to draft replies. We do
          not sell or share your information with third parties for advertising.
        </p>
        <h2 className="text-lg font-semibold">Storage and deletion</h2>
        <p>
          Your data is stored on secure servers and only authorised staff can see it. You can ask to see or delete your
          data by messaging us or calling our hotline {tel}. We will handle your request within 7 working days.
        </p>
        <h2 className="text-lg font-semibold">Contact</h2>
        <p>Vinaduong Transport Cooperative · Hotline {info.hotlineDisplay}</p>
      </div>
    );
  }

  return (
    <div className={wrap}>
      <h1 className="text-2xl font-bold">Chính sách bảo mật</h1>
      <p>
        HTX Vận tải Vinaduong ({info.address}) sử dụng trợ lý tự động để trả lời tin nhắn của khách hàng trên Zalo,
        Facebook Messenger, Telegram và website. Trang này giải thích chúng tôi xử lý thông tin của bạn như thế nào.
      </p>
      <h2 className="text-lg font-semibold">Thông tin chúng tôi thu thập</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Nội dung tin nhắn bạn gửi cho chúng tôi.</li>
        <li>Tên hiển thị và ảnh đại diện mà nền tảng nhắn tin cung cấp.</li>
        <li>Số điện thoại hoặc thông tin liên hệ nếu bạn tự cung cấp trong cuộc trò chuyện.</li>
        <li>
          Thống kê truy cập website: trang đã xem, thời gian xem, trang dẫn tới, loại thiết bị và thành phố (ước lượng).
          Chúng tôi không lưu địa chỉ IP; trình duyệt của bạn giữ một mã khách ngẫu nhiên (localStorage) để đếm lượt quay
          lại.
        </li>
      </ul>
      <h2 className="text-lg font-semibold">Mục đích sử dụng</h2>
      <p>
        Thông tin chỉ dùng để trả lời câu hỏi, tư vấn thuê xe, hợp tác và liên hệ lại khi bạn yêu cầu. Nội dung tin nhắn
        được gửi tới nhà cung cấp mô hình AI (qua OpenRouter) để soạn câu trả lời. Chúng tôi không bán hay chia sẻ thông
        tin của bạn cho bên thứ ba vì mục đích quảng cáo.
      </p>
      <h2 className="text-lg font-semibold">Lưu trữ và xoá dữ liệu</h2>
      <p>
        Dữ liệu được lưu trên máy chủ bảo mật và chỉ nhân viên được phân quyền mới xem được. Bạn có thể yêu cầu xem hoặc
        xoá dữ liệu của mình bằng cách nhắn tin cho chúng tôi hoặc gọi hotline {tel}. Chúng tôi sẽ xử lý trong vòng 7 ngày
        làm việc.
      </p>
      <h2 className="text-lg font-semibold">Liên hệ</h2>
      <p>HTX Vận tải Vinaduong · Hotline {info.hotlineDisplay}</p>
    </div>
  );
}
