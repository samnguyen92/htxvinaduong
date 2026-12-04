"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellOff, BellRing, Loader2, Monitor, Send, Share, Smartphone, Trash2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { playAlert, setSoundEnabled, soundEnabled } from "@/lib/alert-sound";
import {
  currentSubscription,
  isIOS,
  isStandalone,
  pushSupported,
  serialize,
  subscribePush,
} from "@/lib/push-client";
import { removeDevice, removePushSubscription, savePushSubscription, sendTestPush } from "./actions";

type Device = { id: string; endpoint: string; device: string | null; createdAt: string; lastSuccessAt: string | null };

type Status =
  | "loading"
  | "unsupported" // trình duyệt không hỗ trợ
  | "ios-install" // iPhone/iPad chưa thêm vào Màn hình chính
  | "denied" // người dùng đã chặn quyền thông báo
  | "off"
  | "on";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function NotificationSettings({ publicKey, devices }: { publicKey: string; devices: Device[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [busy, start] = useTransition();
  const [testing, startTest] = useTransition();

  useEffect(() => {
    void (async () => {
      setSound(soundEnabled());
      if (!pushSupported()) {
        setStatus(isIOS() && !isStandalone() ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setStatus("denied");
      const sub = await currentSubscription();
      setEndpoint(sub?.endpoint ?? null);
      setStatus(sub && Notification.permission === "granted" ? "on" : "off");
    })();
  }, []);

  function enable() {
    start(async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setStatus(perm === "denied" ? "denied" : "off");
          toast.error("Bạn chưa cho phép trình duyệt hiện thông báo");
          return;
        }
        const sub = await subscribePush(publicKey);
        const res = await savePushSubscription(serialize(sub));
        if (!res.ok) throw new Error(res.error);
        setEndpoint(sub.endpoint);
        setStatus("on");
        toast.success("Đã bật thông báo trên thiết bị này");
        router.refresh();
      } catch (e) {
        toast.error(`Không bật được thông báo: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  }

  function disable() {
    start(async () => {
      const sub = await currentSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setEndpoint(null);
      setStatus("off");
      toast.success("Đã tắt thông báo trên thiết bị này");
      router.refresh();
    });
  }

  function test() {
    startTest(async () => {
      const res = await sendTestPush();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });
  }

  function remove(d: Device) {
    start(async () => {
      if (d.endpoint === endpoint) {
        const sub = await currentSubscription();
        await sub?.unsubscribe();
        setEndpoint(null);
        setStatus("off");
      }
      const res = await removeDevice(d.id);
      if (res.ok) toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="size-4 text-primary" /> Thông báo trên thiết bị này
          </CardTitle>
          <CardDescription>
            Báo ngay khi bot chuyển khách cho nhân viên và khi khách nhắn thêm. Nếu sau 5 phút chưa ai trả lời, hệ thống
            nhắc lại cho cả nhóm. Mỗi nhân viên bật trên từng máy mình dùng.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {status === "loading" && <Loader2 className="size-4 animate-spin text-muted-foreground" />}

          {status === "ios-install" && (
            <div className="grid gap-2 rounded-lg border bg-muted/40 p-4 text-sm">
              <p className="font-medium">Trên iPhone/iPad cần thêm trang vào Màn hình chính trước:</p>
              <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>
                  Mở trang này bằng <b>Safari</b>, bấm nút Chia sẻ <Share className="inline size-3.5" />.
                </li>
                <li>
                  Chọn <b>Thêm vào MH chính</b> (Add to Home Screen), rồi bấm <b>Thêm</b>.
                </li>
                <li>Mở biểu tượng Vinaduong vừa tạo, đăng nhập, vào lại trang Thông báo và bấm Bật.</li>
              </ol>
              <p className="text-xs text-muted-foreground">Cần iOS 16.4 trở lên.</p>
            </div>
          )}

          {status === "unsupported" && (
            <p className="text-sm text-muted-foreground">
              Trình duyệt này không hỗ trợ thông báo đẩy. Hãy dùng Chrome, Edge, Cốc Cốc, Firefox hoặc Safari bản mới.
            </p>
          )}

          {status === "denied" && (
            <p className="text-sm text-destructive">
              Trình duyệt đang chặn thông báo của trang này. Bấm biểu tượng ổ khoá cạnh thanh địa chỉ, cho phép{" "}
              <b>Thông báo</b>, rồi tải lại trang.
            </p>
          )}

          {(status === "off" || status === "on") && (
            <div className="flex flex-wrap items-center gap-3">
              {status === "on" ? (
                <>
                  <Badge className="bg-emerald-600 text-white">Đang bật</Badge>
                  <Button variant="outline" onClick={test} disabled={testing}>
                    {testing ? <Loader2 className="animate-spin" /> : <Send />} Gửi thông báo thử
                  </Button>
                  <Button variant="ghost" onClick={disable} disabled={busy}>
                    <BellOff /> Tắt trên thiết bị này
                  </Button>
                </>
              ) : (
                <Button onClick={enable} disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" /> : <BellRing />} Bật thông báo trên thiết bị này
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="size-4 text-primary" /> Âm báo khi đang mở trang quản trị
          </CardTitle>
          <CardDescription>
            Phát tiếng “ding-dong” và hiện thông báo trong trang khi có khách mới cần nhân viên. Cài đặt riêng cho trình
            duyệt này.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={sound}
              onCheckedChange={(v) => {
                setSound(v);
                setSoundEnabled(v);
              }}
            />
            Bật âm báo
          </label>
          <Button variant="outline" size="sm" onClick={() => playAlert()} disabled={!sound}>
            <Volume2 /> Nghe thử
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Thiết bị của bạn đang nhận thông báo</CardTitle>
          <CardDescription>Gỡ thiết bị không còn dùng (ví dụ máy cũ, máy tính ở nơi khác).</CardDescription>
        </CardHeader>
        <CardContent>
          {devices.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có thiết bị nào.</p>
          ) : (
            <ul className="divide-y">
              {devices.map((d) => {
                const mobile = /iPhone|iPad|Android/.test(d.device ?? "");
                const Icon = mobile ? Smartphone : Monitor;
                return (
                  <li key={d.id} className="flex items-center gap-3 py-3">
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        {d.device || "Thiết bị"}
                        {d.endpoint === endpoint && <Badge variant="secondary">Thiết bị này</Badge>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Bật lúc {fmt(d.createdAt)}
                        {d.lastSuccessAt && ` · Nhận gần nhất ${fmt(d.lastSuccessAt)}`}
                      </p>
                    </div>
                    <Button variant="ghost" size="icon" aria-label="Gỡ thiết bị" onClick={() => remove(d)} disabled={busy}>
                      <Trash2 />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
