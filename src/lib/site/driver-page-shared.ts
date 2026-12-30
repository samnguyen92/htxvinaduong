import { z } from "zod";

/**
 * Trang "Đăng ký tài xế" (/dang-ky-tai-xe). Nội dung admin sửa ở Website → Trang tài xế.
 * Dùng được ở cả trình duyệt (trang quản trị) và máy chủ.
 */

export const DRIVER_PAGE_PATH = "/dang-ky-tai-xe";

const Item = z.object({ title: z.string().trim().min(1).max(120), text: z.string().trim().max(400) });
export type DriverPageItem = z.infer<typeof Item>;

export const DriverPageSchema = z.object({
  enabled: z.boolean(),
  heroTitle: z.string().trim().min(5, "Nhập tiêu đề trang").max(160),
  heroText: z.string().trim().max(400),
  advantages: z.array(Item).min(1, "Cần ít nhất một ưu điểm").max(12),
  steps: z.array(Item).max(8),
  driverDocs: z.array(z.string().trim().min(1).max(200)).max(15),
  carDocs: z.array(z.string().trim().min(1).max(200)).max(15),
  /** Tiền đặt cọc (đồng). 0 = không nhắc tới đặt cọc. */
  deposit: z.number().int().min(0).max(1_000_000_000),
  depositNote: z.string().trim().max(600),
  apps: z.array(z.string().trim().min(1).max(40)).max(10),
  faq: z.array(z.object({ title: z.string().trim().min(1).max(200), text: z.string().trim().max(800) })).max(12),
});
export type DriverPage = z.infer<typeof DriverPageSchema>;

export const DEFAULT_DRIVER_PAGE: DriverPage = {
  enabled: true,
  heroTitle: "Đăng ký làm tài xế cùng HTX Vận tải Vinaduong",
  heroText:
    "Hồ sơ rõ ràng, thủ tục nhanh, được hỗ trợ đăng ký Grab, Be, Xanh SM miễn phí. Để lại thông tin, nhân viên HTX gọi lại tư vấn trong giờ làm việc.",
  advantages: [
    { title: "Hồ sơ rõ ràng, minh bạch", text: "Hợp đồng, phù hiệu và giấy tờ xe đầy đủ, đúng quy định. Bạn giữ bản sao mọi giấy tờ đã ký." },
    { title: "Uy tín nhiều năm trong nghề", text: "HTX hoạt động nhiều năm trong ngành vận tải tại TP.HCM, đồng hành cùng nhiều tài xế và chủ xe." },
    { title: "Hỗ trợ đăng ký app miễn phí", text: "Nhân viên hướng dẫn và làm hồ sơ chạy Grab, Be, Xanh SM… không thu phí dịch vụ." },
    { title: "Có xe hay chưa có xe đều được", text: "Có xe riêng: gia nhập HTX để có phù hiệu và chạy đúng quy định. Chưa có xe: thuê xe của HTX." },
    { title: "Có người hỗ trợ khi cần", text: "Hỗ trợ khi xe gặp sự cố, cần bổ sung giấy tờ hoặc làm lại phù hiệu." },
    { title: "Ưu đãi cho thành viên", text: "Xã viên được giảm giá từ các đối tác của HTX: lốp, dầu nhớt, bảo hiểm…" },
  ],
  steps: [
    { title: "Để lại thông tin", text: "Điền form bên dưới hoặc gọi hotline." },
    { title: "Nhân viên gọi lại", text: "Tư vấn hình thức phù hợp và hẹn ngày nộp hồ sơ." },
    { title: "Nộp hồ sơ, đặt cọc", text: "Mang giấy tờ đến văn phòng HTX, ký hợp đồng và đặt cọc {deposit}." },
    { title: "Đăng ký app, bắt đầu chạy", text: "HTX hỗ trợ đăng ký Grab, Be, Xanh SM miễn phí." },
  ],
  driverDocs: [
    "Căn cước công dân (CCCD) còn hạn",
    "Giấy phép lái xe ô tô hạng B trở lên, còn hạn",
    "Giấy khám sức khoẻ dành cho người lái xe",
    "Phiếu lý lịch tư pháp (nếu ứng dụng yêu cầu)",
    "Ảnh chân dung rõ mặt",
  ],
  carDocs: [
    "Giấy đăng ký xe (cà vẹt)",
    "Giấy chứng nhận đăng kiểm còn hạn",
    "Bảo hiểm trách nhiệm dân sự bắt buộc",
    "Giấy uỷ quyền hoặc hợp đồng mua bán nếu xe không đứng tên bạn",
  ],
  deposit: 2_000_000,
  depositNote: "Nộp cho hợp tác xã khi ký hợp đồng. Điều kiện hoàn cọc được ghi rõ trong hợp đồng.",
  apps: ["Grab", "Be", "Xanh SM"],
  faq: [
    { title: "Tôi chưa có xe có đăng ký được không?", text: "Được. HTX có xe cho tài xế thuê. Nhân viên sẽ tư vấn loại xe và giá thuê phù hợp." },
    { title: "Đăng ký app Grab, Be có mất phí không?", text: "HTX hỗ trợ miễn phí. Bạn chỉ cần chuẩn bị đủ giấy tờ theo yêu cầu của ứng dụng." },
    { title: "Khoản đặt cọc {deposit} dùng để làm gì?", text: "Đây là khoản đặt cọc khi ký hợp đồng với hợp tác xã. Điều kiện hoàn cọc được ghi rõ trong hợp đồng." },
    { title: "Bao lâu thì tôi bắt đầu chạy được?", text: "Tuỳ thời gian duyệt hồ sơ của từng ứng dụng. Nhân viên sẽ báo cụ thể khi nhận đủ giấy tờ." },
  ],
};

export function formatVndAmount(n: number) {
  return `${n.toLocaleString("vi-VN")}đ`;
}

/** Thay {deposit} bằng số tiền cọc. */
export function fillDeposit(text: string, deposit: number) {
  return text.replaceAll("{deposit}", formatVndAmount(deposit));
}

// ---- Soạn thảo ở trang quản trị: mỗi dòng một mục, "Tiêu đề | Mô tả" ----

export function itemsToLines(items: DriverPageItem[]) {
  return items.map((i) => (i.text ? `${i.title} | ${i.text}` : i.title)).join("\n");
}

export function linesToItems(text: string): DriverPageItem[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const at = l.indexOf("|");
      return at < 0 ? { title: l, text: "" } : { title: l.slice(0, at).trim(), text: l.slice(at + 1).trim() };
    });
}

export function linesToList(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

// ---- Form đăng ký ----

export const LICENSE_OPTIONS = ["Hạng B (B1, B2 cũ)", "Hạng C1 / C", "Hạng D trở lên", "Chưa có bằng lái ô tô"] as const;
export const EXPERIENCE_OPTIONS = ["Dưới 1 năm", "1 – 3 năm", "Trên 3 năm"] as const;
export const CAR_OPTIONS = {
  own: { label: "Có xe riêng, muốn gia nhập HTX", intent: "owner_join" },
  rent: { label: "Chưa có xe, muốn thuê xe của HTX", intent: "driver_rent" },
  unsure: { label: "Chưa chắc, cần tư vấn thêm", intent: "driver_rent" },
} as const;
export type CarOption = keyof typeof CAR_OPTIONS;

// ---- Quản lý tài xế đăng ký (Khách tiềm năng → Tài xế đăng ký) ----

/** Giá trị "Nhu cầu" của phiếu khách tạo từ form trang tài xế. */
export const DRIVER_SIGNUP_NEED = "Đăng ký tài xế";

/** Tên trạng thái phiếu khách theo ngữ cảnh tuyển tài xế. */
export const DRIVER_STATUS_LABELS = {
  new: "Mới đăng ký",
  contacted: "Đang xử lý hồ sơ",
  won: "Đã nhận vào HTX",
  lost: "Không phù hợp",
} as const;

/** Mốc tiến độ, lưu trong leads.data (hiện cả ở Khách tiềm năng và tệp Excel). */
export const DRIVER_PROGRESS = {
  docs: { key: "Hồ sơ", done: "Đã nộp đủ", label: "Đã nộp hồ sơ" },
  deposit: { key: "Tiền cọc", done: "Đã nhận", label: "Đã nhận cọc" },
} as const;
export type DriverProgressKey = keyof typeof DRIVER_PROGRESS;

/** Các thông tin form trang tài xế, theo thứ tự hiện ở trang quản lý. */
export const DRIVER_DETAIL_KEYS = ["Bằng lái", "Kinh nghiệm lái xe", "Năm sinh", "Khu vực", "Xe", "Thông tin xe", "Muốn chạy app"] as const;
