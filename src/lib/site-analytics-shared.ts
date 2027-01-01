/**
 * Phân loại lượt xem trang của bộ đếm riêng (không phụ thuộc CSDL, dùng được ở mọi nơi).
 * Xem src/lib/site-analytics.ts.
 */

/** Bot, công cụ kiểm tra và trình duyệt tự động: không tính. */
const BOT_RE =
  /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|embedly|preview|headless|lighthouse|pagespeed|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|undici|go-http|java\/|okhttp|playwright|puppeteer|phantom|selenium/i;

export function isBot(ua: string) {
  return !ua || BOT_RE.test(ua);
}

export type Device = "Điện thoại" | "Máy tính bảng" | "Máy tính";

export function parseUserAgent(ua: string): { device: Device; browser: string; os: string } {
  const device: Device = /iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)
    ? "Máy tính bảng"
    : /Mobi|iPhone|iPod|Android|Windows Phone/i.test(ua)
      ? "Điện thoại"
      : "Máy tính";
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/i.test(ua)
          ? "macOS"
          : /CrOS/i.test(ua)
            ? "ChromeOS"
            : /Linux/i.test(ua)
              ? "Linux"
              : "Khác";
  // Trình duyệt trong ứng dụng (Zalo, Facebook...) xếp trước vì chuỗi của chúng cũng có "Safari"/"Chrome".
  const browser = /Zalo/i.test(ua)
    ? "Zalo"
    : /FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)
      ? "Facebook"
      : /Instagram/i.test(ua)
        ? "Instagram"
        : /TikTok|musical_ly|BytedanceWebview/i.test(ua)
          ? "TikTok"
          : /coc_coc_browser/i.test(ua)
            ? "Cốc Cốc"
            : /Edg(e|A|iOS)?\//i.test(ua)
              ? "Edge"
              : /SamsungBrowser/i.test(ua)
                ? "Samsung Internet"
                : /OPR\/|Opera/i.test(ua)
                  ? "Opera"
                  : /Firefox|FxiOS/i.test(ua)
                    ? "Firefox"
                    : /Chrome|CriOS/i.test(ua)
                      ? "Chrome"
                      : /Safari/i.test(ua)
                        ? "Safari"
                        : "Khác";
  return { device, browser, os };
}

export const SOURCE_DIRECT = "Trực tiếp";
export const SOURCE_INTERNAL = "Nội bộ";

const HOST_SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)coccoc\.com$/, "Cốc Cốc"],
  [/(^|\.)(yahoo|duckduckgo|yandex|baidu)\./, "Tìm kiếm khác"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "Facebook"],
  [/(^|\.)(zalo\.me|zalo\.vn|zaloapp\.com)$/, "Zalo"],
  [/(^|\.)(tiktok\.com)$/, "TikTok"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(t\.me|telegram\.org)$/, "Telegram"],
  [/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com)$/, "Trợ lý AI"],
];

const UTM_SOURCES: [RegExp, string][] = [
  [/^(google|adwords|gads)/i, "Google"],
  [/^(facebook|fb|meta|messenger)/i, "Facebook"],
  [/^zalo/i, "Zalo"],
  [/^tiktok/i, "TikTok"],
  [/^(youtube|yt)/i, "YouTube"],
  [/^(instagram|ig)/i, "Instagram"],
  [/^telegram/i, "Telegram"],
];

/**
 * Nguồn khách: ưu tiên thẻ utm_source / gclid / fbclid trên link, rồi tên miền trang dẫn tới.
 * Chuyển trang ngay trong website tính là "Nội bộ" (không đếm làm nguồn của phiên).
 */
export function classifySource(input: { referrerHost: string | null; ownHosts: string[]; params: URLSearchParams }): string {
  const { referrerHost, ownHosts, params } = input;
  const utm = params.get("utm_source")?.trim();
  if (utm) return UTM_SOURCES.find(([re]) => re.test(utm))?.[1] ?? utm.slice(0, 40);
  if (params.has("gclid") || params.has("gbraid") || params.has("wbraid")) return "Google";
  if (params.has("fbclid")) return "Facebook";
  if (params.has("zarsrc")) return "Zalo";
  if (!referrerHost) return SOURCE_DIRECT;
  const host = referrerHost.replace(/^www\./, "");
  if (ownHosts.some((h) => h.replace(/^www\./, "") === host)) return SOURCE_INTERNAL;
  return HOST_SOURCES.find(([re]) => re.test(host))?.[1] ?? host;
}
