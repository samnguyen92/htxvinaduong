"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { playAlert, unlockAudioOnFirstInteraction } from "@/lib/alert-sound";
import { currentSubscription, pushSupported, registerServiceWorker, serialize } from "@/lib/push-client";
import { savePushSubscription } from "@/app/(app)/settings/notifications/actions";
import type { InboxCounts } from "./sidebar-nav";
import { shouldPoll } from "@/lib/user-activity";

/**
 * Số hội thoại cần xử lý, cập nhật mỗi 10 giây khi trang đang mở.
 * Khi số khách chờ nhân viên tăng: phát âm báo, hiện thông báo trong trang và thêm số vào tiêu đề tab.
 */
export function useInboxAlerts(pathname: string) {
  const router = useRouter();
  const [counts, setCounts] = useState<InboxCounts | null>(null);
  const prevWaiting = useRef<number | null>(null);

  useEffect(() => {
    unlockAudioOnFirstInteraction();
    // Giữ đăng ký thông báo đẩy của thiết bị luôn khớp với tài khoản đang đăng nhập.
    if (pushSupported() && Notification.permission === "granted") {
      void registerServiceWorker()
        .then(() => currentSubscription())
        .then((sub) => (sub ? savePushSubscription(serialize(sub)) : undefined))
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    let tick = 0;
    const load = async (force = false) => {
      tick += 1;
      if (!force && !shouldPoll(tick)) return;
      try {
        const res = await fetch("/api/inbox/counts", { cache: "no-store" });
        if (res.ok && alive) setCounts(await res.json());
      } catch {
        /* bỏ qua lỗi mạng tạm thời */
      }
    };
    void load(true);
    // Thông báo đẩy đã báo ngay khi có khách cần nhân viên, nên số đếm chỉ cần làm mới 30 giây một lần.
    const t = setInterval(() => void load(), 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname]);

  useEffect(() => {
    if (!counts) return;
    const prev = prevWaiting.current;
    prevWaiting.current = counts.waiting;
    if (prev !== null && counts.waiting > prev) {
      playAlert();
      toast.warning("Có khách cần nhân viên hỗ trợ", {
        description: `${counts.waiting} hội thoại đang chờ`,
        duration: 15_000,
        action: { label: "Mở hộp thư", onClick: () => router.push("/inbox") },
      });
    }
  }, [counts, router]);

  useEffect(() => {
    if (!counts) return;
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = counts.waiting > 0 ? `(${counts.waiting}) ${base}` : base;
  }, [counts, pathname]);

  return counts;
}
