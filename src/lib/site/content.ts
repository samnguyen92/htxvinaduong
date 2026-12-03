/**
 * Nội dung website công khai (bước 1: dữ liệu tĩnh).
 * Ở bước 2–3 phần này sẽ chuyển vào CSDL để admin tự sửa trong mục "Website".
 * Những chỗ ghi "TODO nội dung" là nội dung mẫu, cần HTX xác nhận trước khi công khai.
 */

export const site = {
  name: "HTX Vận tải Vinaduong",
  shortName: "Vinaduong",
  fullName: "Hợp tác xã Vận tải Vinaduong",
  tagline: "Đồng hành cùng tài xế, chủ xe và doanh nghiệp vận tải tại TP.HCM",
  description:
    "Hợp tác xã Vận tải Vinaduong cho tài xế thuê xe, nhận xe ô tô gia nhập hợp tác xã và cung cấp xe cho doanh nghiệp tại TP.HCM.",
  address: "212B/32 Nguyễn Trãi, Quận 1, TP.HCM",
  hotline: "0901195816",
  hotlineDisplay: "090.119.5816",
  /** TODO nội dung: thay bằng link Zalo OA chính thức nếu có. */
  zaloUrl: "https://zalo.me/0901195816",
  /** TODO nội dung: link fanpage Facebook. */
  facebookUrl: null as string | null,
  email: null as string | null,
  /** TODO nội dung: mã số thuế / số đăng ký HTX. */
  taxCode: null as string | null,
  workingHours: "Thứ 2 – Chủ nhật, 7:00 – 21:00",
  mapQuery: "212B/32 Nguyễn Trãi, Quận 1, Hồ Chí Minh",
};

export const telHref = `tel:${site.hotline}`;

export type ServiceIcon = "steering" | "handshake" | "building";

export type Service = {
  slug: string;
  icon: ServiceIcon;
  title: string;
  audience: string;
  summary: string;
  intro: string;
  benefits: string[];
  requirements: string[];
  steps: { title: string; text: string }[];
  faqs: { q: string; a: string }[];
};

/** 3 dịch vụ trùng với 3 nhóm khách mà bot đang phân loại. TODO nội dung: HTX xác nhận chi tiết. */
export const services: Service[] = [
  {
    slug: "thue-xe-cho-tai-xe",
    icon: "steering",
    title: "Thuê xe cho tài xế",
    audience: "Dành cho tài xế",
    summary:
      "Tài xế chưa có xe có thể thuê xe của hợp tác xã để chạy dịch vụ, thủ tục nhanh, xe được bảo dưỡng định kỳ.",
    intro:
      "Bạn có bằng lái và muốn chạy xe dịch vụ nhưng chưa có xe riêng? Vinaduong cho thuê xe ô tô theo ngày, tuần hoặc tháng, đầy đủ giấy tờ kinh doanh vận tải để bạn yên tâm bắt đầu.",
    benefits: [
      "Xe đầy đủ phù hiệu, giấy tờ kinh doanh vận tải",
      "Thuê linh hoạt theo ngày, tuần hoặc tháng",
      "Xe được bảo dưỡng định kỳ, hỗ trợ khi xe gặp sự cố",
      "Được tư vấn tham gia các nền tảng gọi xe",
    ],
    requirements: [
      "CCCD và giấy phép lái xe còn hạn, đúng hạng",
      "Sổ hộ khẩu hoặc giấy xác nhận cư trú",
      "Tiền đặt cọc theo loại xe (nhân viên sẽ báo cụ thể)",
    ],
    steps: [
      { title: "Liên hệ tư vấn", text: "Gọi hotline, nhắn Zalo hoặc chat với trợ lý trên website." },
      { title: "Chọn xe và gói thuê", text: "Nhân viên báo xe còn trống, giá thuê và tiền cọc." },
      { title: "Ký hợp đồng", text: "Mang giấy tờ đến văn phòng để kiểm tra và ký hợp đồng." },
      { title: "Nhận xe", text: "Kiểm tra xe cùng nhân viên và bắt đầu chạy." },
    ],
    faqs: [
      { q: "Giá thuê xe bao nhiêu?", a: "Giá phụ thuộc loại xe và thời gian thuê. Vui lòng gọi hotline hoặc nhắn tin để được báo giá mới nhất." },
      { q: "Tôi mới có bằng lái có thuê được không?", a: "Được, miễn bằng lái còn hạn và đúng hạng xe. Nhân viên sẽ tư vấn thêm khi bạn liên hệ." },
    ],
  },
  {
    slug: "gia-nhap-hop-tac-xa",
    icon: "handshake",
    title: "Gia nhập hợp tác xã",
    audience: "Dành cho chủ xe",
    summary:
      "Chủ xe ô tô đưa xe vào hợp tác xã để được cấp phù hiệu, quản lý hồ sơ và kinh doanh vận tải đúng quy định.",
    intro:
      "Theo quy định, xe kinh doanh vận tải phải thuộc một đơn vị có giấy phép. Gia nhập Vinaduong, xe của bạn được làm phù hiệu, quản lý hồ sơ và hỗ trợ thủ tục để kinh doanh hợp pháp.",
    benefits: [
      "Hỗ trợ làm phù hiệu xe hợp đồng, xe taxi công nghệ",
      "Quản lý hồ sơ, nhắc hạn đăng kiểm và bảo hiểm",
      "Thủ tục nhanh, phí quản lý rõ ràng",
      "Có thể cho hợp tác xã thuê lại xe khi không sử dụng",
    ],
    requirements: [
      "Giấy đăng ký xe (cà vẹt) và CCCD của chủ xe",
      "Giấy chứng nhận kiểm định còn hạn",
      "Bảo hiểm trách nhiệm dân sự còn hạn",
    ],
    steps: [
      { title: "Liên hệ tư vấn", text: "Cho chúng tôi biết loại xe, đời xe và nhu cầu của bạn." },
      { title: "Chuẩn bị hồ sơ", text: "Nhân viên hướng dẫn giấy tờ cần nộp và mức phí." },
      { title: "Ký hợp đồng thành viên", text: "Ký hợp đồng gia nhập tại văn phòng hợp tác xã." },
      { title: "Nhận phù hiệu", text: "Hợp tác xã làm thủ tục và bàn giao phù hiệu cho xe." },
    ],
    faqs: [
      { q: "Phí gia nhập và phí quản lý là bao nhiêu?", a: "Mức phí tuỳ loại xe và loại phù hiệu. Vui lòng liên hệ để được báo phí cụ thể." },
      { q: "Mất bao lâu để có phù hiệu?", a: "Thời gian phụ thuộc cơ quan cấp phép. Nhân viên sẽ báo thời gian dự kiến khi nhận hồ sơ." },
    ],
  },
  {
    slug: "cho-doanh-nghiep-thue-xe",
    icon: "building",
    title: "Cho doanh nghiệp thuê xe",
    audience: "Dành cho doanh nghiệp",
    summary:
      "Cung cấp xe ô tô cho doanh nghiệp đưa đón nhân viên, phục vụ sự kiện hoặc thuê dài hạn, có hoá đơn đầy đủ.",
    intro:
      "Vinaduong cung cấp xe cho doanh nghiệp theo hợp đồng ngắn hạn hoặc dài hạn: đưa đón nhân viên, đón tiếp đối tác, sự kiện, công tác tỉnh. Có thể thuê kèm tài xế.",
    benefits: [
      "Nhiều loại xe, có thể thuê kèm tài xế",
      "Hợp đồng và hoá đơn đầy đủ",
      "Giá ưu đãi khi thuê dài hạn hoặc nhiều xe",
      "Một đầu mối liên hệ, hỗ trợ nhanh khi có sự cố",
    ],
    requirements: [
      "Thông tin doanh nghiệp (tên, mã số thuế, người liên hệ)",
      "Nhu cầu: loại xe, số lượng, thời gian và lộ trình",
    ],
    steps: [
      { title: "Gửi nhu cầu", text: "Cho chúng tôi biết loại xe, số lượng, thời gian và lộ trình." },
      { title: "Nhận báo giá", text: "Vinaduong gửi báo giá và phương án xe phù hợp." },
      { title: "Ký hợp đồng", text: "Hai bên thống nhất và ký hợp đồng dịch vụ." },
      { title: "Bàn giao xe", text: "Xe và tài xế (nếu có) có mặt đúng lịch." },
    ],
    faqs: [
      { q: "Có xuất hoá đơn VAT không?", a: "Có, hợp tác xã xuất hoá đơn đầy đủ theo hợp đồng." },
      { q: "Có thuê xe kèm tài xế được không?", a: "Được. Hãy ghi rõ nhu cầu khi liên hệ để chúng tôi báo giá phù hợp." },
    ],
  },
];

export function getService(slug: string) {
  return services.find((s) => s.slug === slug);
}

/** Lý do chọn Vinaduong (không dùng con số chưa xác thực). */
export const reasons = [
  { title: "Đúng quy định", text: "Hồ sơ, phù hiệu và hợp đồng rõ ràng, minh bạch." },
  { title: "Thủ tục nhanh", text: "Nhân viên hướng dẫn từng bước, hạn chế đi lại." },
  { title: "Hỗ trợ tận tình", text: "Có người hỗ trợ khi xe gặp sự cố hoặc cần giấy tờ." },
  { title: "Tư vấn mọi lúc", text: "Trợ lý tự động trả lời 24/7 trên website, Zalo và Facebook." },
];

export const navItems = [
  { href: "/", label: "Trang chủ" },
  { href: "/gioi-thieu", label: "Giới thiệu" },
  { href: "/dich-vu", label: "Dịch vụ" },
  { href: "/tin-tuc", label: "Tin tức" },
  { href: "/lien-he", label: "Liên hệ" },
];
