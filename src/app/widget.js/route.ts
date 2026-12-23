import { appUrl } from "@/lib/channels/store";

/**
 * Script nhúng: <script src="https://.../widget.js" data-key="..." async></script>
 * Tạo nút chat nổi góc phải và iframe trỏ về /w/[key].
 * Tuỳ chọn: data-color="#d71f26", data-mobile-bottom="6" (khoảng cách đáy trên điện thoại, px),
 * data-lang="en" (giao diện tiếng Anh; mặc định tiếng Việt). Bot vẫn tự trả lời theo ngôn ngữ khách viết.
 * Trang nhúng có thể gọi window.__vdWidget.open("câu soạn sẵn") để mở chat với câu hỏi điền sẵn.
 */
export function GET() {
  const base = appUrl();
  const js = `(function(){
  var s = document.currentScript || document.querySelector('script[src*="/widget.js"][data-key]');
  if (!s) return;
  var lang = s.getAttribute('data-lang') === 'en' ? 'en' : 'vi';
  // Đã có widget (ví dụ chuyển trang tiếng Việt ↔ tiếng Anh): chỉ đổi ngôn ngữ.
  if (window.__vdWidget) { if (window.__vdWidget.setLang) window.__vdWidget.setLang(lang); return; }
  var key = s.getAttribute('data-key'); if (!key) return;
  var labels = { vi: 'Chat với chúng tôi', en: 'Chat with us' };
  var color = s.getAttribute('data-color') || '#d71f26';
  var base = ${JSON.stringify(base)};
  var btn = document.createElement('button');
  btn.setAttribute('aria-label', labels[lang]);
  btn.style.cssText = 'position:fixed;right:20px;bottom:20px;width:60px;height:60px;border-radius:50%;border:0;cursor:pointer;z-index:2147483646;box-shadow:0 6px 20px rgba(0,0,0,.25);background:'+color+';color:#fff;display:flex;align-items:center;justify-content:center;transition:transform .15s';
  btn.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  // Khung chat chỉ được tạo khi khách bấm nút lần đầu: khách không mở chat thì không tốn lượt gọi máy chủ.
  var frame = null;
  // Mã thành viên giới thiệu (cookie vd_ref do link ?ref= đặt): chuyển vào khung chat để ghi người giới thiệu.
  function ref(){ var m = document.cookie.match(/(?:^|; )vd_ref=([A-Z0-9]{6})(?:;|$)/); return m ? '&ref=' + m[1] : ''; }
  function src(l){ return base + '/w/' + encodeURIComponent(key) + '?origin=' + encodeURIComponent(location.origin) + (l === 'en' ? '&lang=en' : '') + ref(); }
  var mb = parseInt(s.getAttribute('data-mobile-bottom') || '', 10);
  var mq = window.matchMedia ? window.matchMedia('(max-width: 767px)') : null;
  function bottom(){ return (!isNaN(mb) && mq && mq.matches) ? mb : 20; }
  function place(){ var b = bottom(); btn.style.bottom = b + 'px'; if (frame) frame.style.bottom = (b + 72) + 'px'; }
  function ensureFrame(){
    if (frame) return frame;
    frame = document.createElement('iframe');
    frame.title = 'Chat';
    frame.src = src(lang);
    frame.style.cssText = 'position:fixed;right:20px;width:370px;height:560px;max-width:calc(100vw - 24px);max-height:calc(100vh - 110px);border:0;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.25);z-index:2147483647;display:none;background:#fff';
    document.body.appendChild(frame);
    place();
    return frame;
  }
  // Báo cho khung chat biết đang mở hay đóng: đóng thì khung chat ngừng tải tin mới.
  function notify(){ if (frame && frame.contentWindow) frame.contentWindow.postMessage({ vd: 'visibility', open: open }, base); }
  place(); if (mq && mq.addEventListener) mq.addEventListener('change', place);
  var open = false;
  function setOpen(v){ if (v && !open && typeof window.gtag === 'function') { try { window.gtag('event', 'open_chat'); } catch (e) {} } open = v; if (v) ensureFrame(); if (frame) frame.style.display = v ? 'block' : 'none'; btn.style.transform = v ? 'scale(.92)' : ''; notify(); }
  btn.onclick = function(){ setOpen(!open); };
  // Câu soạn sẵn chờ khung chat tải xong (open(text) gọi trước khi khung chat sẵn sàng).
  var ready = false, prefill = null;
  function sendPrefill(){ if (ready && prefill && frame && frame.contentWindow) { frame.contentWindow.postMessage({ vd: 'prefill', text: prefill }, base); prefill = null; } }
  window.addEventListener('message', function(e){
    if (e.origin !== base) return;
    if (e.data === 'vd-close') setOpen(false);
    if (e.data === 'vd-ready') { ready = true; notify(); sendPrefill(); }
  });
  window.__vdWidget = {
    setLang: function(l){ if (l === lang) return; lang = l; ready = false; btn.setAttribute('aria-label', labels[l]); if (frame) frame.src = src(l); },
    // Mở khung chat, điền sẵn câu hỏi (khách bấm gửi). Ví dụ: window.__vdWidget.open('Cho tôi gặp nhân viên...')
    open: function(text){ if (typeof text === 'string' && text) prefill = text.slice(0, 1000); setOpen(true); sendPrefill(); }
  };
  document.body.appendChild(btn);
})();`;
  return new Response(js, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
