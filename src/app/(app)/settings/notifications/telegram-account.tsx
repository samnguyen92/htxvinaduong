"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Link2, Loader2, Send, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createTelegramLink, unlinkTelegram } from "./actions";

type Props = {
  botUsername: string;
  linked: boolean;
  telegramName: string | null;
  /** Đang có đường dẫn liên kết chưa dùng (hết hạn lúc này, ms). */
  pendingUntil: number | null;
};

/** Liên kết tài khoản Telegram của người đang đăng nhập, để bấm "Tiếp nhận" ngay trong nhóm nhận báo. */
export function TelegramAccount({ botUsername, linked, telegramName, pendingUntil }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [url, setUrl] = useState<string | null>(null);
  const waiting = !linked && (url !== null || pendingUntil !== null);

  // Chờ người dùng bấm Start trong Telegram: tải lại vài giây một lần để thấy đã liên kết.
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [waiting, router]);

  // Vừa liên kết xong.
  const wasLinked = useRef(linked);
  useEffect(() => {
    if (linked && !wasLinked.current) toast.success("Đã liên kết Telegram");
    wasLinked.current = linked;
  }, [linked]);

  function link() {
    // Mở tab trước (trong lúc người dùng vừa bấm) để trình duyệt không chặn cửa sổ bật lên.
    const tab = window.open("about:blank", "_blank");
    start(async () => {
      const res = await createTelegramLink();
      if (!res.ok) {
        tab?.close();
        return void toast.error(res.error);
      }
      setUrl(res.url!);
      if (tab) tab.location.href = res.url!;
    });
  }

  function unlink() {
    if (!confirm("Huỷ liên kết Telegram? Bạn sẽ không bấm Tiếp nhận trong nhóm được nữa.")) return;
    start(async () => {
      const res = await unlinkTelegram();
      setUrl(null);
      if (res.ok) toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="mt-6 grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="size-4 text-primary" /> Telegram của bạn
          </CardTitle>
          <CardDescription>
            Liên kết tài khoản Telegram để bấm <b>✋ Tiếp nhận</b> ngay dưới tin báo trong nhóm nhân viên, không cần mở trang
            quản trị. Trả lời khách vẫn làm trong Hộp thư.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          {linked ? (
            <div className="flex flex-wrap items-center gap-3">
              <Badge className="bg-emerald-600 text-white">Đã liên kết</Badge>
              {telegramName && <span>{telegramName}</span>}
              <Button variant="ghost" size="sm" onClick={unlink} disabled={busy} className="ml-auto">
                <Unlink /> Huỷ liên kết
              </Button>
            </div>
          ) : (
            <>
              <div>
                <Button onClick={link} disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" /> : <Link2 />} Liên kết Telegram
                </Button>
              </div>
              {waiting && (
                <div className="grid gap-2 rounded-lg border border-dashed bg-muted/30 p-3 text-muted-foreground">
                  <p>
                    Telegram mở ra cuộc trò chuyện với <b>@{botUsername}</b>: bấm <b>Start</b> (Bắt đầu). Bot trả lời “Đã liên
                    kết” là xong.
                  </p>
                  {url && (
                    <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                      Chưa thấy Telegram mở? Bấm vào đây <ExternalLink className="size-3.5" />
                    </a>
                  )}
                  <p className="flex items-center gap-2 text-xs">
                    <Loader2 className="size-3 animate-spin" /> Đang chờ… Đường dẫn dùng một lần, hết hạn sau 15 phút.
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
