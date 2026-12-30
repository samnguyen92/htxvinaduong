/** Nhãn tiếng Việt dùng chung cho server và client. */
export const INTENT_LABELS = {
  driver_rent: "Tài xế thuê xe",
  owner_join: "Chủ xe gia nhập",
  company_rent: "Công ty thuê xe",
  other: "Khác",
  unknown: "Chưa rõ",
} as const;
export type Intent = keyof typeof INTENT_LABELS;

export const INTENT_COLORS: Record<Intent, string> = {
  driver_rent: "bg-sky-600/10 text-sky-700",
  owner_join: "bg-amber-500/15 text-amber-800",
  company_rent: "bg-violet-600/10 text-violet-700",
  other: "bg-neutral-500/10 text-neutral-700",
  unknown: "bg-neutral-500/10 text-neutral-500",
};

export const CONVERSATION_STATUS_LABELS = {
  waiting: "Chờ tiếp nhận",
  human: "Nhân viên đang xử lý",
  bot: "Bot đang trả lời",
  closed: "Đã đóng",
} as const;

export const LEAD_STATUS_LABELS = {
  new: "Mới",
  contacted: "Đã liên hệ",
  won: "Thành công",
  lost: "Huỷ",
} as const;
export type LeadStatus = keyof typeof LEAD_STATUS_LABELS;

export const LEAD_STATUS_COLORS: Record<LeadStatus, string> = {
  new: "bg-primary/10 text-primary",
  contacted: "bg-sky-600/10 text-sky-700",
  won: "bg-emerald-600/10 text-emerald-700",
  lost: "bg-neutral-500/10 text-neutral-600",
};

/** Sự kiện một nhóm chat (Telegram) có thể nhận báo. */
export const NOTIFY_EVENT_LABELS = {
  handoff: "Khách cần nhân viên",
  reminder: "Nhắc lại sau 5 phút chưa ai tiếp nhận",
  message: "Khách nhắn thêm (khi đang chờ / đang xử lý)",
  web_lead: "Đăng ký tư vấn trên website",
  driver_signup: "Tài xế đăng ký (trang Đăng ký tài xế)",
  member_signup: "Thành viên mới đăng ký (chờ duyệt)",
  trip_update: "Tài xế nhận / từ chối / hoàn thành chuyến",
  partner_offer: "Đối tác gửi ưu đãi chờ duyệt",
} as const;
export type NotifyEvent = keyof typeof NOTIFY_EVENT_LABELS;
export const NOTIFY_EVENTS = Object.keys(NOTIFY_EVENT_LABELS) as NotifyEvent[];
