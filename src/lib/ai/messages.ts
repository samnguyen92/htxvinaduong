import type { Bot } from "@/db/schema";
import type { Lang } from "@/lib/lang";

/** Câu trả lời soạn sẵn (không qua AI) theo ngôn ngữ của khách. */
const DEFAULTS = {
  vi: {
    welcome: null as string | null,
    handoff: "Dạ, em đã chuyển cho nhân viên tư vấn, anh/chị vui lòng đợi trong giây lát ạ.",
    alreadyWaiting:
      "Dạ, em đã báo nhân viên tư vấn rồi ạ, anh/chị vui lòng đợi trong giây lát. Trong lúc chờ, anh/chị cần hỏi gì em có thể trả lời ngay ạ.",
    busy: "Xin lỗi anh/chị, hệ thống đang bận. Nhân viên sẽ liên hệ lại ngay ạ.",
  },
  en: {
    welcome:
      "Hello! Welcome to Vinaduong Transport Cooperative. We rent cars to drivers and businesses, and help car owners join the cooperative. How can I help you today?",
    handoff: "Thank you! I've passed your request to our staff. Someone will get back to you shortly.",
    alreadyWaiting:
      "I've already let our staff know and someone will be with you shortly. In the meantime, feel free to ask me anything.",
    busy: "Sorry, our system is busy right now. A staff member will get back to you shortly.",
  },
};

type BotMessages = Pick<Bot, "welcomeMessage" | "handoffMessage" | "welcomeMessageEn" | "handoffMessageEn">;

export function cannedMessages(bot: BotMessages, lang: Lang) {
  const d = DEFAULTS[lang];
  if (lang === "en") {
    return {
      welcome: bot.welcomeMessageEn || d.welcome,
      handoff: bot.handoffMessageEn || d.handoff,
      alreadyWaiting: d.alreadyWaiting,
      busy: d.busy,
    };
  }
  return {
    welcome: bot.welcomeMessage || d.welcome,
    handoff: bot.handoffMessage || d.handoff,
    alreadyWaiting: d.alreadyWaiting,
    busy: d.busy,
  };
}
