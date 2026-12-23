import type { Lang } from "@/lib/lang";
import type { Channel } from "@/db/schema";

export type ChannelType = Channel["type"];

/** Tin nhắn khách gửi đến, đã chuẩn hoá từ mọi nền tảng. */
export type IncomingMessage = {
  /** ID người gửi phía nền tảng (Telegram chat id, Facebook PSID, Zalo user id, id khách web). */
  externalUserId: string;
  /** ID tin nhắn phía nền tảng, dùng chống xử lý trùng khi nền tảng gửi lại webhook. */
  externalMessageId?: string;
  text: string;
  /** Thông tin hiển thị có sẵn trong webhook (nếu có). */
  profile?: { name?: string; avatarUrl?: string };
  /** Tin nhắn bắt đầu cuộc trò chuyện (ví dụ /start của Telegram): gửi lời chào thay vì gọi AI. */
  isStart?: boolean;
  /** Ngôn ngữ gợi ý (khách mở chat từ website tiếng Anh). Bot vẫn ưu tiên ngôn ngữ khách thật sự viết. */
  langHint?: Lang;
  /** Mã thành viên giới thiệu (khách đến website từ link ?ref= rồi chat). Lưu vào contacts.metadata. */
  referralCode?: string;
};

// ---------- Cấu hình (bí mật) của từng kênh ----------

export type TelegramConfig = {
  botToken: string;
  /** Chuỗi ngẫu nhiên Telegram gửi kèm header để xác thực webhook. */
  secretToken: string;
  botUsername?: string;
};

export type ZaloBotConfig = {
  botToken: string;
  /** Chuỗi ngẫu nhiên Zalo gửi kèm header X-Bot-Api-Secret-Token để xác thực webhook. */
  secretToken: string;
  /** Tên tài khoản bot (account_name trong getMe). */
  botName?: string;
  botId?: string;
};

export type FacebookConfig = {
  pageId: string;
  pageName?: string;
  pageAccessToken: string;
  appSecret: string;
  /** Chuỗi do hệ thống tạo, dán vào ô "Verify token" của Meta. */
  verifyToken: string;
};

export type ZaloConfig = {
  appId: string;
  appSecret: string;
  /** "OA Secret Key" trong mục Webhook của ứng dụng Zalo, dùng kiểm tra chữ ký. */
  oaSecretKey?: string;
  oaId?: string;
  oaName?: string;
  accessToken?: string;
  refreshToken?: string;
  /** Thời điểm access token hết hạn (ms). */
  accessTokenExpiresAt?: number;
  /** PKCE code_verifier trong lúc chờ người dùng cấp quyền. */
  pendingCodeVerifier?: string;
};

export type WebConfig = {
  title: string;
  color: string;
  /** Danh sách domain được phép nhúng widget, để trống = cho phép tất cả. */
  allowedOrigins: string[];
};

export type ChannelConfigMap = {
  telegram: TelegramConfig;
  zalo_bot: ZaloBotConfig;
  facebook: FacebookConfig;
  zalo: ZaloConfig;
  web: WebConfig;
};

export const CHANNEL_LABELS: Record<ChannelType, string> = {
  zalo: "Zalo OA",
  facebook: "Facebook Messenger",
  telegram: "Telegram",
  zalo_bot: "Zalo Bot",
  web: "Chat trên website",
};

/** Giới hạn độ dài một tin nhắn của từng nền tảng. */
export const MAX_MESSAGE_LENGTH: Record<ChannelType, number> = {
  telegram: 4000,
  facebook: 1900,
  zalo: 1900,
  zalo_bot: 1900,
  web: 10000,
};
