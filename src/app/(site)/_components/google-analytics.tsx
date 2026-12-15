import Script from "next/script";
import { MEASUREMENT_ID_RE } from "@/lib/google/config";

/**
 * Mã theo dõi Google Analytics 4 cho website (admin nhập mã G-XXXX trong Cài đặt → Google Analytics).
 * GA4 tự ghi lượt xem khi chuyển trang (Enhanced measurement: "Page changes based on browser history events").
 * Thêm sự kiện riêng: click_call (bấm số điện thoại), click_zalo (bấm link Zalo); open_chat do widget.js gửi.
 */
export function GoogleAnalytics({ id }: { id: string }) {
  // Chỉ chèn mã đúng định dạng vào script.
  if (!MEASUREMENT_ID_RE.test(id)) return null;
  const inline = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', '${id}');
document.addEventListener('click', function (e) {
  var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  if (!a) return;
  var href = a.getAttribute('href') || '';
  if (href.indexOf('tel:') === 0) gtag('event', 'click_call', { link_url: href });
  else if (/zalo\\.me/i.test(href)) gtag('event', 'click_zalo', { link_url: href });
}, true);`;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {inline}
      </Script>
    </>
  );
}
