"use client";

/**
 * Theo dõi lần cuối người dùng thao tác (chuột, phím, chạm, cuộn) để giảm tần suất tải lại khi không ai dùng.
 * Mỗi lần tải lại là một lượt gọi máy chủ (Vercel tính hạn mức theo lượt gọi).
 */
let lastActivity = Date.now();
let listening = false;

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const mark = () => {
    lastActivity = Date.now();
  };
  for (const ev of ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "focus"]) {
    window.addEventListener(ev, mark, { passive: true, capture: true });
  }
}

/** Người dùng không thao tác trong `ms` mili giây. */
export function isUserIdle(ms = 2 * 60_000) {
  listen();
  return Date.now() - lastActivity > ms;
}

/**
 * Có nên tải lại ở lần đếm này không: chỉ khi tab đang hiển thị; khi người dùng không thao tác
 * thì chỉ tải mỗi `idleEvery` lần đếm.
 */
export function shouldPoll(tick: number, idleEvery = 4) {
  if (document.visibilityState !== "visible") return false;
  return !isUserIdle() || tick % idleEvery === 0;
}
