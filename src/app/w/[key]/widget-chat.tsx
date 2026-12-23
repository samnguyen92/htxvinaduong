"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SendHorizontal, X } from "lucide-react";

type Msg = { id: string; role: "user" | "bot" | "staff"; content: string; createdAt: string };

const STORAGE_KEY = "vd_visitor";

const TEXT = {
  vi: {
    subtitle: "Thường trả lời ngay",
    close: "Đóng",
    typing: "Đang trả lời",
    placeholder: "Nhập tin nhắn…",
    send: "Gửi",
    sendFailed: "Không gửi được tin nhắn, vui lòng thử lại.",
    offline: "Mất kết nối, vui lòng thử lại.",
  },
  en: {
    subtitle: "Usually replies instantly",
    close: "Close",
    typing: "Typing",
    placeholder: "Type a message…",
    send: "Send",
    sendFailed: "Your message could not be sent. Please try again.",
    offline: "Connection lost. Please try again.",
  },
};

function getVisitorId() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && /^[A-Za-z0-9_-]{16,64}$/.test(saved)) return saved;
  } catch {
    /* trình duyệt chặn bộ nhớ */
  }
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const id = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* bỏ qua */
  }
  return id;
}

export function WidgetChat({
  lang,
  channelKey,
  title,
  color,
  welcome,
  embedded,
  referralCode,
}: {
  lang: "vi" | "en";
  channelKey: string;
  title: string;
  color: string;
  welcome: string | null;
  embedded: boolean;
  /** Mã thành viên giới thiệu khách (từ link ?ref= trên website). */
  referralCode?: string;
}) {
  const [visitor, setVisitor] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** Thời điểm khách gửi tin gần nhất: gửi tin thì tải tin mới dày lại. */
  const [lastSent, setLastSent] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const api = `/api/widget/${encodeURIComponent(channelKey)}`;
  const tx = TEXT[lang];

  const refresh = useCallback(
    async (id: string) => {
      const res = await fetch(`${api}?visitor=${id}`, { cache: "no-store" });
      if (res.ok) setMessages(((await res.json()) as { messages: Msg[] }).messages);
    },
    [api],
  );

  // Khung chat nhúng: trang chủ báo đang mở hay đóng; đóng thì không tải tin mới.
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (!embedded) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent) return;
      const d = e.data as { vd?: string; open?: boolean; text?: unknown } | null;
      if (d && d.vd === "visibility" && typeof d.open === "boolean") setOpen(d.open);
      // Trang chủ mở chat kèm câu soạn sẵn (ví dụ nút "Chat với nhân viên" ở trang sản phẩm): khách chỉ cần bấm gửi.
      if (d && d.vd === "prefill" && typeof d.text === "string") {
        setInput(d.text.slice(0, 1000));
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage("vd-ready", "*");
    return () => window.removeEventListener("message", onMessage);
  }, [embedded]);

  useEffect(() => {
    const id = getVisitorId();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc localStorage chỉ làm được sau khi mount
    setVisitor(id);
  }, []);

  useEffect(() => {
    if (!visitor || !open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh chỉ đặt state sau khi tải xong (bất đồng bộ)
    void refresh(visitor);
    // Tải tin mới định kỳ để nhận câu trả lời của nhân viên; thưa dần khi lâu không có tin mới.
    let delay = 6000;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh(visitor);
      delay = Math.min(delay * 1.5, 30_000);
      timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    return () => clearTimeout(timer);
  }, [visitor, open, refresh, lastSent]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, pending]);

  async function send() {
    const text = input.trim();
    if (!text || !visitor || pending) return;
    setInput("");
    setError(null);
    setPending(text);
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor, text, lang, ref: referralCode }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setError(j.error && j.error.length > 10 ? j.error : tx.sendFailed);
        setInput(text);
      }
      await refresh(visitor);
      setLastSent(Date.now());
    } catch {
      setError(tx.offline);
      setInput(text);
    } finally {
      setPending(null);
    }
  }

  return (
    <div lang={lang} className="flex h-svh flex-col bg-white text-[14px]">
      <header className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: color }}>
        <span className="grid size-9 place-items-center overflow-hidden rounded-full bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-144.webp" alt="" className="size-8 object-contain" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{title}</p>
          <p className="text-xs text-white/80">{tx.subtitle}</p>
        </div>
        {embedded && (
          <button
            type="button"
            onClick={() => window.parent.postMessage("vd-close", "*")}
            className="rounded-full p-1.5 hover:bg-white/15"
            aria-label={tx.close}
          >
            <X className="size-5" />
          </button>
        )}
      </header>

      <div className="flex-1 space-y-2.5 overflow-y-auto bg-neutral-50 px-3 py-4">
        {welcome && (
          <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2 whitespace-pre-wrap shadow-sm">
            {welcome}
          </div>
        )}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <div
                className="max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 whitespace-pre-wrap text-white"
                style={{ background: color }}
              >
                {m.content}
              </div>
            </div>
          ) : (
            <div key={m.id} className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2 whitespace-pre-wrap shadow-sm">
              {m.content}
            </div>
          ),
        )}
        {pending && (
          <>
            <div className="flex justify-end">
              <div
                className="max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 whitespace-pre-wrap text-white opacity-70"
                style={{ background: color }}
              >
                {pending}
              </div>
            </div>
            <div className="inline-flex gap-1 rounded-2xl bg-white px-4 py-3 shadow-sm" aria-label={tx.typing}>
              {[0, 150, 300].map((d) => (
                <span key={d} className="size-1.5 animate-bounce rounded-full bg-neutral-400" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          </>
        )}
        {error && <p className="text-center text-xs text-red-600">{error}</p>}
        <div ref={bottomRef} />
      </div>

      <form
        className="flex items-end gap-2 border-t p-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          rows={input.length > 40 ? 3 : 1}
          maxLength={1000}
          placeholder={tx.placeholder}
          className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border px-3 py-2 outline-none focus:border-neutral-400"
        />
        <button
          type="submit"
          disabled={!input.trim() || !!pending}
          className="grid size-10 place-items-center rounded-xl text-white disabled:opacity-40"
          style={{ background: color }}
          aria-label={tx.send}
        >
          <SendHorizontal className="size-5" />
        </button>
      </form>
    </div>
  );
}
