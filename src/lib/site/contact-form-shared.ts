import { z } from "zod";
import type { Lang } from "@/lib/lang";

/**
 * Cấu hình form "Đăng ký tư vấn" trên website (admin sửa ở Website → Form đăng ký).
 * Dùng được ở cả trình duyệt (trang quản trị) và máy chủ.
 */

/** Nhóm khách của phiếu khách tiềm năng (enum customer_intent, trừ "unknown"). */
export const NEED_INTENTS = ["driver_rent", "owner_join", "company_rent", "other"] as const;
export type NeedIntent = (typeof NEED_INTENTS)[number];

const Text2 = z.object({ vi: z.string().trim().max(300), en: z.string().trim().max(300) });
export type Text2 = z.infer<typeof Text2>;

/** Các đoạn chữ sửa được. Để trống = dùng câu mặc định của website. */
export const TEXT_KEYS = [
  "contactTitle",
  "contactText",
  "serviceTitle",
  "serviceText",
  "productTitle",
  "productText",
  "messageLabel",
  "messagePlaceholder",
  "submit",
  "sentTitle",
  "sentText",
] as const;
export type TextKey = (typeof TEXT_KEYS)[number];

export const TEXT_DEFAULTS: Record<TextKey, { vi: string; en: string }> = {
  contactTitle: { vi: "Đăng ký tư vấn", en: "Request a call back" },
  contactText: { vi: "Chúng tôi sẽ liên hệ lại trong giờ làm việc.", en: "We will get back to you during opening hours." },
  serviceTitle: { vi: "Đăng ký tư vấn", en: "Request a call back" },
  serviceText: {
    vi: "Để lại số điện thoại, nhân viên sẽ gọi lại báo giá và hướng dẫn thủ tục.",
    en: "Leave your phone number and our staff will call you with a quote and next steps.",
  },
  productTitle: { vi: "Hoặc để lại số điện thoại", en: "Or leave your phone number" },
  productText: {
    vi: "Nhân viên gọi lại báo giá, tình trạng hàng và hẹn lắp đặt.",
    en: "We will call you back with the price, availability and an installation time.",
  },
  messageLabel: { vi: "Lời nhắn", en: "Message" },
  messagePlaceholder: {
    vi: "Loại xe, thời gian, số lượng... để chúng tôi tư vấn nhanh hơn",
    en: "Vehicle type, dates, number of vehicles... so we can help you faster",
  },
  submit: { vi: "Gửi thông tin, nhận tư vấn", en: "Send and get a call back" },
  sentTitle: { vi: "Đã gửi thông tin!", en: "Thank you!" },
  sentText: {
    vi: "Nhân viên Vinaduong sẽ gọi lại cho bạn sớm. Cần gấp, vui lòng gọi {hotline}.",
    en: "Our staff will call you back soon. For urgent requests, please call {hotline}.",
  },
};

export const TEXT_LABELS: Record<TextKey, { label: string; hint?: string }> = {
  contactTitle: { label: "Tiêu đề form ở trang Liên hệ" },
  contactText: { label: "Dòng mô tả ở trang Liên hệ" },
  serviceTitle: { label: "Tiêu đề form trong trang dịch vụ" },
  serviceText: { label: "Dòng mô tả trong trang dịch vụ" },
  productTitle: { label: "Tiêu đề form trong trang sản phẩm" },
  productText: { label: "Dòng mô tả trong trang sản phẩm" },
  messageLabel: { label: "Tên ô Lời nhắn" },
  messagePlaceholder: { label: "Chữ gợi ý trong ô Lời nhắn" },
  submit: { label: "Chữ trên nút gửi" },
  sentTitle: { label: "Tiêu đề sau khi gửi xong" },
  sentText: { label: "Lời cảm ơn sau khi gửi xong", hint: "Viết {hotline} để chèn số hotline." },
};

const Id = z.string().regex(/^[a-z0-9_]{2,24}$/, "Mã không hợp lệ");

const Need = z.object({
  id: Id,
  label: Text2.extend({ vi: z.string().trim().min(1, "Nhập tên lựa chọn").max(120) }),
  intent: z.enum(NEED_INTENTS),
  enabled: z.boolean(),
});
export type NeedOption = z.infer<typeof Need>;

const Field = z.object({
  id: Id,
  label: Text2.extend({ vi: z.string().trim().min(1, "Nhập tên ô hỏi thêm").max(80) }),
  kind: z.enum(["text", "select"]),
  /** Lựa chọn (ô dạng chọn), tiếng Việt; tiếng Anh theo cùng thứ tự, thiếu thì dùng tiếng Việt. */
  options: z.array(z.string().trim().min(1).max(80)).max(30),
  optionsEn: z.array(z.string().trim().max(80)).max(30),
  placeholder: Text2,
  required: z.boolean(),
  /** Hiện ở mọi form hay chỉ form trang Liên hệ. */
  scope: z.enum(["all", "contact"]),
  enabled: z.boolean(),
});
export type ExtraField = z.infer<typeof Field>;

export const ContactFormSettingsSchema = z
  .object({
    texts: z.object(Object.fromEntries(TEXT_KEYS.map((k) => [k, Text2])) as Record<TextKey, typeof Text2>),
    needs: z.array(Need).max(12),
    fields: z.array(Field).max(8),
  })
  .superRefine((v, ctx) => {
    if (!v.needs.some((n) => n.enabled)) ctx.addIssue({ code: "custom", message: "Cần bật ít nhất một lựa chọn ở ô “Bạn cần”" });
    const ids = [...v.needs.map((n) => n.id), ...v.fields.map((f) => f.id)];
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Có mã lựa chọn / ô hỏi thêm bị trùng" });
    for (const f of v.fields) {
      if (f.kind === "select" && f.options.length < 2) {
        ctx.addIssue({ code: "custom", message: `Ô “${f.label.vi}” dạng chọn cần ít nhất 2 lựa chọn` });
      }
    }
  });
export type ContactFormSettings = z.infer<typeof ContactFormSettingsSchema>;

const emptyText = { vi: "", en: "" };

export const DEFAULT_CONTACT_FORM: ContactFormSettings = {
  texts: Object.fromEntries(TEXT_KEYS.map((k) => [k, emptyText])) as Record<TextKey, Text2>,
  needs: [
    { id: "driver_rent", label: { vi: "Tôi là tài xế, muốn thuê xe", en: "I'm a driver and want to rent a car" }, intent: "driver_rent", enabled: true },
    { id: "owner_join", label: { vi: "Tôi có xe, muốn gia nhập HTX", en: "I own a car and want to join the cooperative" }, intent: "owner_join", enabled: true },
    { id: "company_rent", label: { vi: "Doanh nghiệp cần thuê xe", en: "My company needs to rent vehicles" }, intent: "company_rent", enabled: true },
    { id: "other", label: { vi: "Nhu cầu khác", en: "Something else" }, intent: "other", enabled: true },
  ],
  fields: [],
};

/** Nơi đặt form, quyết định tiêu đề và ô hỏi thêm nào hiện. */
export type FormPlacement = "contact" | "service" | "product";

/** Cấu hình đã chọn ngôn ngữ, gửi xuống form trên website. */
export type ContactFormView = {
  title: string;
  text: string;
  messageLabel: string;
  messagePlaceholder: string;
  submit: string;
  sentTitle: string;
  /** Còn chứa {hotline}. */
  sentText: string;
  needs: { id: string; label: string }[];
  fields: { id: string; label: string; kind: "text" | "select"; options: { value: string; label: string }[]; placeholder: string; required: boolean }[];
};

/**
 * Chữ theo ngôn ngữ. Ô trống thì dùng câu mặc định của website (nếu có);
 * bản tiếng Anh không có câu mặc định (lựa chọn, ô do admin thêm) thì dùng bản tiếng Việt.
 */
function pick(t: Text2, lang: Lang, fallback?: { vi: string; en: string }) {
  if (lang === "en") return t.en || fallback?.en || t.vi;
  return t.vi || fallback?.vi || "";
}

export function resolveContactForm(s: ContactFormSettings, lang: Lang, placement: FormPlacement): ContactFormView {
  const text = (k: TextKey) => pick(s.texts[k], lang, TEXT_DEFAULTS[k]);
  const titleKey = `${placement}Title` as TextKey;
  const textKey = `${placement}Text` as TextKey;
  return {
    title: text(titleKey),
    text: text(textKey),
    messageLabel: text("messageLabel"),
    messagePlaceholder: text("messagePlaceholder"),
    submit: text("submit"),
    sentTitle: text("sentTitle"),
    sentText: text("sentText"),
    needs: s.needs.filter((n) => n.enabled).map((n) => ({ id: n.id, label: pick(n.label, lang) })),
    fields: s.fields
      .filter((f) => f.enabled && (f.scope === "all" || placement === "contact"))
      .map((f) => ({
        id: f.id,
        label: pick(f.label, lang),
        kind: f.kind,
        // Giá trị gửi lên luôn là bản tiếng Việt để nhân viên đọc được.
        options: f.options.map((o, i) => ({ value: o, label: (lang === "en" && f.optionsEn[i]) || o })),
        placeholder: pick(f.placeholder, lang),
        required: f.required,
      })),
  };
}
