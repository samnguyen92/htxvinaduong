import type { Lang } from "@/lib/lang";
import { pagePath, SERVICE_SLUGS, type PageKey } from "./i18n";

/**
 * Nội dung website công khai, tiếng Việt và tiếng Anh.
 * - Thông tin liên hệ (hotline, địa chỉ, Zalo...) do admin sửa trong Website → Thông tin chung: xem `info.ts`.
 * - Nội dung giới thiệu và dịch vụ bên dưới là nội dung mẫu ("TODO nội dung"), cần HTX xác nhận.
 *   Sửa tiếng Việt thì nhớ sửa luôn bản tiếng Anh tương ứng.
 */

type Text = Record<Lang, string>;

/** Phần cố định của thương hiệu. */
const SITE = {
  name: { vi: "HTX Vận tải Vinaduong", en: "Vinaduong Transport Cooperative" },
  shortName: { vi: "Vinaduong", en: "Vinaduong" },
  fullName: { vi: "Hợp tác xã Vận tải Vinaduong", en: "Vinaduong Transport Cooperative" },
  tagline: {
    vi: "Đồng hành cùng tài xế, chủ xe và doanh nghiệp vận tải tại TP.HCM",
    en: "Supporting drivers, car owners and businesses in Ho Chi Minh City",
  },
  description: {
    vi: "Hợp tác xã Vận tải Vinaduong cho tài xế thuê xe, nhận xe ô tô gia nhập hợp tác xã và cung cấp xe cho doanh nghiệp tại TP.HCM.",
    en: "Vinaduong Transport Cooperative rents cars to drivers, registers privately owned cars under the cooperative and provides vehicles for businesses in Ho Chi Minh City.",
  },
} satisfies Record<string, Text>;

export function siteText(lang: Lang) {
  return {
    name: SITE.name[lang],
    shortName: SITE.shortName[lang],
    fullName: SITE.fullName[lang],
    tagline: SITE.tagline[lang],
    description: SITE.description[lang],
  };
}

/** Bản tiếng Việt, dùng ở trang quản trị, sitemap và những chỗ không theo ngôn ngữ. */
export const site = siteText("vi");

export type ServiceIcon = "steering" | "handshake" | "building";

type ServiceContent = {
  title: string;
  audience: string;
  summary: string;
  intro: string;
  benefits: string[];
  requirements: string[];
  steps: { title: string; text: string }[];
  faqs: { q: string; a: string }[];
};

type ServiceSource = {
  /** Đường dẫn tiếng Việt, cũng là mã dịch vụ lưu trong form đăng ký. */
  id: string;
  /** Nhóm khách tương ứng khi tạo khách tiềm năng từ form đăng ký. */
  intent: "driver_rent" | "owner_join" | "company_rent";
  icon: ServiceIcon;
} & Record<Lang, ServiceContent>;

export type Service = ServiceContent & {
  id: string;
  /** Đường dẫn theo ngôn ngữ đang xem. */
  slug: string;
  href: string;
  intent: ServiceSource["intent"];
  icon: ServiceIcon;
};

/** 3 dịch vụ trùng với 3 nhóm khách mà bot đang phân loại. TODO nội dung: HTX xác nhận chi tiết. */
const SERVICES: ServiceSource[] = [
  {
    id: "thue-xe-cho-tai-xe",
    intent: "driver_rent",
    icon: "steering",
    vi: {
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
    en: {
      title: "Car rental for drivers",
      audience: "For drivers",
      summary:
        "Drivers without their own car can rent one from the cooperative to work as a ride-hailing or contract driver. Quick paperwork, regularly serviced cars.",
      intro:
        "Have a driving licence and want to drive for a living but no car of your own? Vinaduong rents cars by the day, week or month, with all the commercial transport permits in place so you can start right away.",
      benefits: [
        "Cars come with commercial transport badges and permits",
        "Flexible daily, weekly or monthly rental",
        "Regular maintenance and support if the car breaks down",
        "Advice on joining ride-hailing platforms",
      ],
      requirements: [
        "Citizen ID (or passport) and a valid driving licence of the right class",
        "Proof of residence",
        "A deposit depending on the car (our staff will confirm the amount)",
      ],
      steps: [
        { title: "Get in touch", text: "Call the hotline, message us on Zalo or chat with the assistant on this website." },
        { title: "Choose a car and plan", text: "Our staff confirm available cars, the rental price and the deposit." },
        { title: "Sign the contract", text: "Bring your documents to our office to check them and sign the contract." },
        { title: "Pick up the car", text: "Inspect the car together with our staff and start driving." },
      ],
      faqs: [
        { q: "How much does it cost to rent a car?", a: "It depends on the car and the rental period. Call the hotline or send us a message for the latest prices." },
        { q: "I just got my licence. Can I still rent?", a: "Yes, as long as your licence is valid and covers the vehicle class. Our staff will advise you when you contact us." },
      ],
    },
  },
  {
    id: "gia-nhap-hop-tac-xa",
    intent: "owner_join",
    icon: "handshake",
    vi: {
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
    en: {
      title: "Join the cooperative",
      audience: "For car owners",
      summary:
        "Car owners register their vehicles with the cooperative to get a commercial transport badge, have their paperwork managed and operate legally.",
      intro:
        "Vietnamese law requires commercial vehicles to belong to a licensed transport operator. Join Vinaduong and we handle the badge, keep your vehicle records and help with the paperwork so you can operate legally.",
      benefits: [
        "Badges for contract cars and ride-hailing cars",
        "Vehicle records managed, with reminders for inspection and insurance renewals",
        "Fast paperwork and transparent management fees",
        "Option to rent your car to the cooperative when you are not using it",
      ],
      requirements: [
        "Vehicle registration certificate and the owner's citizen ID",
        "A valid vehicle inspection certificate",
        "Valid third-party liability insurance",
      ],
      steps: [
        { title: "Get in touch", text: "Tell us the make, model year and what you need." },
        { title: "Prepare documents", text: "Our staff explain the documents required and the fees." },
        { title: "Sign the membership contract", text: "Sign the membership contract at the cooperative's office." },
        { title: "Receive the badge", text: "The cooperative handles the application and hands over the badge for your car." },
      ],
      faqs: [
        { q: "How much are the joining and management fees?", a: "Fees depend on the vehicle and badge type. Please contact us for an exact quote." },
        { q: "How long does it take to get a badge?", a: "It depends on the licensing authority. Our staff will give you an estimate when we receive your documents." },
      ],
    },
  },
  {
    id: "cho-doanh-nghiep-thue-xe",
    intent: "company_rent",
    icon: "building",
    vi: {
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
    en: {
      title: "Car rental for businesses",
      audience: "For businesses",
      summary:
        "Vehicles for staff shuttles, events or long-term rental, with proper contracts and VAT invoices.",
      intro:
        "Vinaduong provides vehicles to businesses on short or long-term contracts: staff shuttles, airport pick-ups for partners, events and business trips to other provinces. Cars can come with a driver.",
      benefits: [
        "A range of vehicles, with or without a driver",
        "Proper contracts and VAT invoices",
        "Better rates for long-term or multi-vehicle rentals",
        "A single point of contact and quick support if anything goes wrong",
      ],
      requirements: [
        "Company details (name, tax code, contact person)",
        "Your needs: vehicle type, number of vehicles, dates and route",
      ],
      steps: [
        { title: "Send your request", text: "Tell us the vehicle type, quantity, dates and route." },
        { title: "Get a quote", text: "Vinaduong sends a quote and a suitable vehicle plan." },
        { title: "Sign the contract", text: "Both sides agree on the terms and sign a service contract." },
        { title: "Vehicle handover", text: "The vehicles (and drivers, if booked) arrive on schedule." },
      ],
      faqs: [
        { q: "Do you issue VAT invoices?", a: "Yes, the cooperative issues full VAT invoices under the contract." },
        { q: "Can we rent a car with a driver?", a: "Yes. Please mention it when you contact us so we can quote accordingly." },
      ],
    },
  },
];

function localize(s: ServiceSource, lang: Lang): Service {
  const slug = SERVICE_SLUGS[s.id]?.[lang] ?? s.id;
  return { ...s[lang], id: s.id, slug, href: pagePath(lang, "service", s.id), intent: s.intent, icon: s.icon };
}

export function getServices(lang: Lang): Service[] {
  return SERVICES.map((s) => localize(s, lang));
}

/** Tìm dịch vụ theo đường dẫn của ngôn ngữ đang xem. */
export function getServiceBySlug(lang: Lang, slug: string) {
  return getServices(lang).find((s) => s.slug === slug);
}

/** Tìm dịch vụ theo mã (đường dẫn tiếng Việt). */
export function getServiceById(id: string, lang: Lang = "vi") {
  const s = SERVICES.find((x) => x.id === id);
  return s ? localize(s, lang) : undefined;
}

/** Bản tiếng Việt (sitemap, form đăng ký). */
export const services = getServices("vi");

/** Lý do chọn Vinaduong (không dùng con số chưa xác thực). */
const REASONS: Record<Lang, { title: string; text: string }[]> = {
  vi: [
    { title: "Đúng quy định", text: "Hồ sơ, phù hiệu và hợp đồng rõ ràng, minh bạch." },
    { title: "Thủ tục nhanh", text: "Nhân viên hướng dẫn từng bước, hạn chế đi lại." },
    { title: "Hỗ trợ tận tình", text: "Có người hỗ trợ khi xe gặp sự cố hoặc cần giấy tờ." },
    { title: "Tư vấn mọi lúc", text: "Trợ lý tự động trả lời 24/7 trên website, Zalo và Facebook." },
  ],
  en: [
    { title: "Fully compliant", text: "Clear, transparent records, badges and contracts." },
    { title: "Fast paperwork", text: "Our staff guide you step by step, so you make fewer trips." },
    { title: "Real support", text: "Someone to help when a car breaks down or you need documents." },
    { title: "Answers any time", text: "Our assistant replies 24/7 on the website, Zalo and Facebook, in English or Vietnamese." },
  ],
};

export function getReasons(lang: Lang) {
  return REASONS[lang];
}

const NAV: { page: PageKey; label: Text }[] = [
  { page: "home", label: { vi: "Trang chủ", en: "Home" } },
  { page: "about", label: { vi: "Giới thiệu", en: "About" } },
  { page: "services", label: { vi: "Dịch vụ", en: "Services" } },
  { page: "news", label: { vi: "Tin tức", en: "News" } },
  { page: "contact", label: { vi: "Liên hệ", en: "Contact" } },
];

export function getNavItems(lang: Lang) {
  return NAV.map((n) => ({ href: pagePath(lang, n.page), label: n.label[lang] }));
}
