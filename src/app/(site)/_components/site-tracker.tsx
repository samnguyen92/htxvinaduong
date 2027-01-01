"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Bộ đếm người truy cập riêng (xem src/lib/site-analytics.ts).
 * Không dùng cookie: mã khách và mã phiên lưu trong localStorage của trình duyệt.
 */

const VISITOR_KEY = "vd_vid";
const SESSION_KEY = "vd_sid";
const SESSION_IDLE_MS = 30 * 60_000;
const PING_MS = 30_000;

function randomId() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
}

const memory: Record<string, string> = {};
function store(key: string, value?: string) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    // Trình duyệt chặn localStorage (chế độ riêng tư...): giữ tạm trong trang.
    if (value === undefined) return memory[key] ?? null;
    memory[key] = value;
  }
  return value ?? null;
}

function readSession(): { id: string; t: number } | null {
  try {
    const s = JSON.parse(store(SESSION_KEY) ?? "null");
    return s?.id && Date.now() - s.t <= SESSION_IDLE_MS ? s : null;
  } catch {
    return null;
  }
}

function ids() {
  let visitor = store(VISITOR_KEY);
  const isNew = !visitor;
  if (!visitor) visitor = store(VISITOR_KEY, randomId())!;
  const session = readSession()?.id ?? randomId();
  return { visitor, session, isNew };
}

/** Gia hạn phiên. Phiên đã quá 30 phút không hoạt động thì để hết hạn (lần xem sau là phiên mới). */
function touchSession(id: string, isNewView = false) {
  if (!isNewView && readSession()?.id !== id) return;
  store(SESSION_KEY, JSON.stringify({ id, t: Date.now() }));
}

function beacon(url: string, body: object) {
  const data = JSON.stringify(body);
  if (navigator.sendBeacon?.(url, new Blob([data], { type: "application/json" }))) return;
  void fetch(url, { method: "POST", body: data, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
}

export function SiteTracker() {
  const pathname = usePathname();
  const view = useRef<{ id: string; visitor: string; session: string } | null>(null);
  const prevUrl = useRef<string | null>(null);

  useEffect(() => {
    const { visitor, session, isNew } = ids();
    touchSession(session, true);
    const url = location.pathname + location.search;
    // Lần đầu: trang dẫn tới thật; chuyển trang trong website: trang trước đó.
    const referrer = prevUrl.current ? location.origin + prevUrl.current : document.referrer;
    prevUrl.current = url;

    let cancelled = false;
    const ping = () => {
      const v = view.current;
      if (!v || cancelled) return;
      touchSession(v.session);
      beacon("/api/track/ping", { id: v.id, v: v.visitor });
    };
    fetch("/api/track", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ v: visitor, s: session, n: isNew, u: url, r: referrer }),
    })
      .then((r) => (r.status === 200 ? r.json() : null))
      .then((j: { id?: string } | null) => {
        if (j?.id && !cancelled) view.current = { id: j.id, visitor, session };
      })
      .catch(() => {});

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") ping();
    }, PING_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") ping();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", ping);
    return () => {
      // Rời trang này (chuyển trang trong website): chốt thời gian xem.
      ping();
      cancelled = true;
      view.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", ping);
    };
  }, [pathname]);

  return null;
}
