"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  MessageCircle,
  MessagesSquare,
  PlugZap,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useFormSubmit } from "@/lib/use-form-submit";
import {
  deleteChannel,
  saveFacebook,
  saveTelegram,
  saveWeb,
  saveZalo,
  saveZaloBot,
  setChannelEnabled,
  startZaloAuth,
  testChannel,
  type ActionResult,
} from "./actions";

type Base = {
  id: string;
  name: string;
  status: "connected" | "disconnected" | "error";
  statusMessage: string | null;
  enabled: boolean;
  webhookUrl: string;
};
export type ChannelView =
  | (Base & { type: "telegram"; botUsername: string | null })
  | (Base & { type: "zalo_bot"; botName: string | null })
  | (Base & { type: "facebook"; pageName: string | null; verifyToken: string; hasAppSecret: boolean })
  | (Base & { type: "zalo"; appId: string; oaName: string | null; authorized: boolean; hasOaSecret: boolean })
  | (Base & { type: "web"; key: string; title: string; color: string; allowedOrigins: string[] });

export type Views = Partial<{ [K in ChannelView["type"]]: Extract<ChannelView, { type: K }> }>;

export function ChannelsBoard({
  channels,
  appUrl,
  isPublic,
  flash,
}: {
  channels: Views;
  appUrl: string;
  isPublic: boolean;
  flash: { ok: string | null; error: string | null };
}) {
  const router = useRouter();
  const pathname = usePathname();

  // Thông báo trả về từ trang cấp quyền Zalo (?ok= / ?error=), hiện một lần rồi xoá khỏi URL.
  useEffect(() => {
    if (!flash.ok && !flash.error) return;
    if (flash.ok) toast.success(flash.ok);
    if (flash.error) toast.error(flash.error);
    router.replace(pathname);
  }, [flash.ok, flash.error, pathname, router]);

  return (
    <div className="grid gap-5">
      {!isPublic && (
        <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Hệ thống đang chạy ở địa chỉ {appUrl}</p>
            <p className="mt-1">
              Zalo, Facebook và Telegram chỉ gửi tin nhắn đến địa chỉ <b>https://</b> công khai. Sau khi đưa lên
              Hostinger, đặt biến môi trường <code>APP_URL</code> là tên miền thật (ví dụ https://cskh.vinaduong.vn)
              rồi quay lại trang này. Khung chat website vẫn thử được ngay.
            </p>
          </div>
        </div>
      )}
      <ZaloCard channel={channels.zalo} appUrl={appUrl} />
      <ZaloBotCard channel={channels.zalo_bot} />
      <FacebookCard channel={channels.facebook} />
      <TelegramCard channel={channels.telegram} />
      <WebCard channel={channels.web} appUrl={appUrl} />
    </div>
  );
}

// ---------- Khung chung ----------

function StatusBadge({ channel }: { channel?: Base }) {
  if (!channel) return <Badge variant="secondary">Chưa thiết lập</Badge>;
  if (!channel.enabled) return <Badge variant="secondary">Đang tắt</Badge>;
  if (channel.status === "connected")
    return (
      <Badge className="gap-1 bg-emerald-600/10 text-emerald-700">
        <CheckCircle2 className="size-3" /> Đang hoạt động
      </Badge>
    );
  if (channel.status === "error")
    return (
      <Badge className="gap-1 bg-red-600/10 text-red-700">
        <XCircle className="size-3" /> Lỗi
      </Badge>
    );
  return <Badge variant="secondary">Chưa kết nối</Badge>;
}

function ChannelShell({
  icon,
  iconClass,
  title,
  description,
  channel,
  children,
  extraActions,
}: {
  icon: ReactNode;
  iconClass: string;
  title: string;
  description: string;
  channel?: Base;
  children: ReactNode;
  extraActions?: ReactNode;
}) {
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message ?? "Đã xong");
      else toast.error(r.error);
    });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start gap-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-lg text-white ${iconClass}`}>{icon}</span>
          <div className="min-w-0 flex-1">
            <CardTitle className="flex flex-wrap items-center gap-2">
              {title} <StatusBadge channel={channel} />
            </CardTitle>
            <CardDescription className="mt-1">{description}</CardDescription>
          </div>
          {channel && (
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={channel.enabled}
                disabled={busy}
                onCheckedChange={(v) => run(() => setChannelEnabled(channel.id, v))}
              />
              Bot trả lời
            </label>
          )}
        </div>
        {channel?.status === "error" && channel.statusMessage && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{channel.statusMessage}</p>
        )}
        {channel?.status === "disconnected" && channel.statusMessage && (
          <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm">{channel.statusMessage}</p>
        )}
      </CardHeader>
      <CardContent className="grid gap-5">
        {children}
        {channel && (
          <div className="flex flex-wrap gap-2 border-t pt-4">
            {extraActions}
            <Button variant="outline" size="sm" disabled={busy} onClick={() => run(() => testChannel(channel.id))}>
              {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Kiểm tra kết nối
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto text-red-600 hover:text-red-700"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    `Xoá kênh ${title}? Bot sẽ ngừng nhận tin từ kênh này. Lịch sử hội thoại vẫn được giữ lại.`,
                  )
                )
                  run(() => deleteChannel(channel.id));
              }}
            >
              <Trash2 /> Xoá kênh
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CopyField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Sao chép ${label}`}
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Guide({ title, children, defaultOpen }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group rounded-lg border bg-muted/30 px-4 py-3 text-sm" open={defaultOpen}>
      <summary className="cursor-pointer font-medium select-none">{title}</summary>
      <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:text-xs">
        {children}
      </ol>
    </details>
  );
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
      {children} <ExternalLink className="size-3" />
    </a>
  );
}

function useSaveForm(action: (prev: ActionResult | undefined, fd: FormData) => Promise<ActionResult>) {
  return useFormSubmit<ActionResult>(action, (r) => {
    if (r.ok) toast.success(r.message ?? "Đã lưu");
  });
}

function FormError({ state }: { state: ActionResult | undefined }) {
  if (!state || state.ok) return null;
  return <p className="text-sm text-red-600">{state.error}</p>;
}

// ---------- Zalo ----------

function ZaloCard({ channel, appUrl }: { channel?: Extract<ChannelView, { type: "zalo" }>; appUrl: string }) {
  const [state, action, pending] = useSaveForm(saveZalo);
  const [authing, startAuth] = useTransition();
  const callbackUrl = `${appUrl}/api/channels/zalo/callback`;

  const connectButton = channel && (
    <Button
      size="sm"
      disabled={authing}
      onClick={() =>
        startAuth(async () => {
          const r = await startZaloAuth(channel.id);
          if (r.ok) window.location.href = r.url;
          else toast.error(r.error);
        })
      }
    >
      {authing ? <Loader2 className="animate-spin" /> : <PlugZap />}
      {channel.authorized ? "Cấp quyền lại" : "Kết nối với Zalo"}
    </Button>
  );

  return (
    <ChannelShell
      icon={<MessageCircle className="size-5" />}
      iconClass="bg-[#0068ff]"
      title="Zalo Official Account"
      description={
        channel?.oaName
          ? `Đang kết nối OA “${channel.oaName}”. Bot trả lời tin nhắn khách gửi vào OA.`
          : "Bot trả lời tin nhắn khách gửi vào Zalo OA của HTX."
      }
      channel={channel}
      extraActions={connectButton}
    >
      <Guide title="Hướng dẫn lấy thông tin Zalo (làm một lần)" defaultOpen={!channel}>
        <li>
          Đăng nhập <ExtLink href="https://developers.zalo.me">developers.zalo.me</ExtLink> bằng tài khoản Zalo là quản
          trị viên của OA. Chọn <b>Tạo ứng dụng mới</b>, điền tên (ví dụ “Vinaduong CSKH”).
        </li>
        <li>
          Trong ứng dụng, vào <b>Official Account → Thiết lập chung</b>, liên kết OA của HTX. Ở mục <b>Callback URL</b>{" "}
          dán đường dẫn bên dưới.
        </li>
        <li>
          Vào <b>Xác thực domain</b>, nhập tên miền <code>{appUrl.replace(/^https?:\/\//, "")}</code>, chọn cách xác thực
          bằng thẻ meta. Gửi mã đó cho người quản trị kỹ thuật để đặt vào biến <code>ZALO_SITE_VERIFICATION</code>, sau đó
          bấm Xác thực.
        </li>
        <li>
          Vào <b>Webhook</b>: dán <b>Webhook URL</b> bên dưới, bật các sự kiện <code>user_send_text</code>,{" "}
          <code>user_send_image</code>, <code>follow</code>. Sao chép <b>OA Secret Key</b> trên trang này.
        </li>
        <li>
          Vào <b>Thiết lập chung</b> của ứng dụng, sao chép <b>ID ứng dụng</b> và <b>Khóa bí mật của ứng dụng</b>, dán
          vào form dưới đây rồi bấm Lưu.
        </li>
        <li>
          Bấm <b>Kết nối với Zalo</b>, đăng nhập và đồng ý cấp quyền cho OA. Hệ thống tự làm mới token sau đó.
        </li>
      </Guide>

      <div className="grid gap-4 md:grid-cols-2">
        <CopyField label="Callback URL" value={callbackUrl} hint="Dán vào ô Callback URL của ứng dụng Zalo" />
        {channel ? (
          <CopyField label="Webhook URL" value={channel.webhookUrl} hint="Dán vào mục Webhook của ứng dụng Zalo" />
        ) : (
          <p className="self-end text-sm text-muted-foreground">Webhook URL sẽ hiện sau khi lưu thông tin ứng dụng.</p>
        )}
      </div>

      <form onSubmit={action} className="grid gap-4 md:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="zalo-app-id">ID ứng dụng (App ID)</Label>
          <Input id="zalo-app-id" name="appId" inputMode="numeric" defaultValue={channel?.appId} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="zalo-secret">Khóa bí mật ứng dụng</Label>
          <Input
            id="zalo-secret"
            name="appSecret"
            type="password"
            autoComplete="off"
            placeholder={channel ? "Đã lưu (để trống nếu không đổi)" : ""}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="zalo-oa-secret">OA Secret Key (mục Webhook)</Label>
          <Input
            id="zalo-oa-secret"
            name="oaSecretKey"
            type="password"
            autoComplete="off"
            placeholder={channel?.hasOaSecret ? "Đã lưu (để trống nếu không đổi)" : "Khuyến nghị nhập"}
          />
        </div>
        <div className="flex items-center gap-3 md:col-span-3">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Lưu thông tin ứng dụng
          </Button>
          <FormError state={state} />
        </div>
      </form>
    </ChannelShell>
  );
}

// ---------- Facebook ----------

function FacebookCard({ channel }: { channel?: Extract<ChannelView, { type: "facebook" }> }) {
  const [state, action, pending] = useSaveForm(saveFacebook);
  return (
    <ChannelShell
      icon={<MessagesSquare className="size-5" />}
      iconClass="bg-[#0866ff]"
      title="Facebook Messenger"
      description={
        channel?.pageName
          ? `Đang kết nối trang “${channel.pageName}”.`
          : "Bot trả lời tin nhắn khách gửi vào Fanpage qua Messenger."
      }
      channel={channel}
    >
      <Guide title="Hướng dẫn lấy thông tin Facebook (làm một lần)" defaultOpen={!channel}>
        <li>
          Vào <ExtLink href="https://developers.facebook.com/apps">developers.facebook.com/apps</ExtLink> bằng tài khoản
          quản trị Fanpage. Bấm <b>Tạo ứng dụng</b>, chọn trường hợp sử dụng <b>Tương tác với khách hàng trên Messenger</b>.
        </li>
        <li>
          Vào <b>Cài đặt ứng dụng → Thông tin cơ bản</b>, sao chép <b>Khóa bí mật của ứng dụng</b> (App Secret).
        </li>
        <li>
          Trong mục <b>Messenger → Cài đặt API</b>, phần <b>Tạo mã truy cập</b>: kết nối Fanpage của HTX rồi bấm{" "}
          <b>Tạo mã</b>, sao chép Page Access Token. Dán cả hai vào form dưới đây và bấm Lưu.
        </li>
        <li>
          Cũng trong trang đó, phần <b>Định cấu hình Webhook</b>: dán <b>Callback URL</b> và <b>Verify token</b> bên dưới,
          bấm Xác minh và lưu. Sau đó bật trường <code>messages</code> và <code>messaging_postbacks</code> cho Fanpage.
        </li>
        <li>
          Để khách ngoài nhận được trả lời, ứng dụng cần ở chế độ <b>Live</b> và được duyệt quyền{" "}
          <code>pages_messaging</code> (cần đường dẫn Chính sách bảo mật: <code>/privacy</code> của hệ thống này). Trước khi
          duyệt, chỉ quản trị viên ứng dụng nhắn thử được.
        </li>
      </Guide>

      {channel && (
        <div className="grid gap-4 md:grid-cols-2">
          <CopyField label="Callback URL" value={channel.webhookUrl} />
          <CopyField label="Verify token" value={channel.verifyToken} />
        </div>
      )}

      <form onSubmit={action} className="grid gap-4 md:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="fb-token">Page Access Token</Label>
          <Input
            id="fb-token"
            name="pageAccessToken"
            type="password"
            autoComplete="off"
            required
            placeholder={channel ? "Dán token mới để cập nhật" : "EAA…"}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="fb-secret">App Secret</Label>
          <Input
            id="fb-secret"
            name="appSecret"
            type="password"
            autoComplete="off"
            placeholder={channel?.hasAppSecret ? "Đã lưu (để trống nếu không đổi)" : "32 ký tự"}
          />
        </div>
        <div className="flex items-center gap-3 md:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} {channel ? "Cập nhật" : "Lưu và kết nối"}
          </Button>
          <FormError state={state} />
        </div>
      </form>
    </ChannelShell>
  );
}

// ---------- Telegram ----------

function TelegramCard({ channel }: { channel?: Extract<ChannelView, { type: "telegram" }> }) {
  const [state, action, pending] = useSaveForm(saveTelegram);
  return (
    <ChannelShell
      icon={<Send className="size-5" />}
      iconClass="bg-[#229ed9]"
      title="Telegram"
      description={
        channel?.botUsername ? `Đang kết nối bot @${channel.botUsername}.` : "Bot trả lời tin nhắn riêng gửi tới bot Telegram."
      }
      channel={channel}
      extraActions={
        channel?.botUsername && (
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={`https://t.me/${channel.botUsername}`} target="_blank" rel="noreferrer" />}>
            <ExternalLink /> Mở bot
          </Button>
        )
      }
    >
      <Guide title="Hướng dẫn tạo bot Telegram" defaultOpen={!channel}>
        <li>
          Mở Telegram, tìm <ExtLink href="https://t.me/BotFather">@BotFather</ExtLink> và gửi lệnh <code>/newbot</code>.
        </li>
        <li>Đặt tên hiển thị và username cho bot (phải kết thúc bằng “bot”, ví dụ VinaduongCSKH_bot).</li>
        <li>
          BotFather gửi lại một <b>token</b> dạng <code>123456789:AA…</code>. Dán vào ô dưới đây và bấm Lưu, hệ thống tự
          đăng ký webhook.
        </li>
      </Guide>
      <form onSubmit={action} className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-64 flex-1 gap-1.5">
          <Label htmlFor="tg-token">Bot token</Label>
          <Input
            id="tg-token"
            name="botToken"
            type="password"
            autoComplete="off"
            required
            placeholder={channel ? "Dán token mới để đổi bot" : "123456789:AA…"}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} {channel ? "Cập nhật" : "Lưu và kết nối"}
        </Button>
        <div className="basis-full">
          <FormError state={state} />
        </div>
      </form>
    </ChannelShell>
  );
}

// ---------- Zalo Bot ----------

function ZaloBotCard({ channel }: { channel?: Extract<ChannelView, { type: "zalo_bot" }> }) {
  const [state, action, pending] = useSaveForm(saveZaloBot);
  return (
    <ChannelShell
      icon={<Bot className="size-5" />}
      iconClass="bg-[#0068ff]"
      title="Zalo Bot"
      description={
        channel?.botName
          ? `Đang kết nối ${channel.botName}.`
          : "Bot Zalo tạo bằng tài khoản Zalo cá nhân (Zalo Bot Creator), không cần Official Account. Bot tự trả lời, chỉ báo nhân viên khi khách cần gặp người."
      }
      channel={channel}
    >
      <Guide title="Hướng dẫn tạo Zalo Bot" defaultOpen={!channel}>
        <li>
          Trên điện thoại, mở <ExtLink href="https://zalo.me/s/botcreator/">Zalo Bot Creator</ExtLink> (hoặc trong Zalo tìm
          “Zalo Bot Manager” → <b>Tạo bot</b>).
        </li>
        <li>
          Đặt tên bot (bắt buộc bắt đầu bằng chữ <b>Bot</b>, ví dụ <code>Bot Vinaduong</code>), ảnh đại diện, mô tả rồi bấm{" "}
          <b>Tạo Bot</b>.
        </li>
        <li>
          Zalo gửi <b>Bot Token</b> (dạng <code>123456789:abc…</code>) vào tin nhắn Zalo của bạn. Dán vào ô dưới đây và bấm
          Lưu, hệ thống tự đăng ký webhook.
        </li>
        <li>
          Gửi đường dẫn hoặc mã QR của bot (trong trang thông tin bot của Zalo Bot Creator) cho khách, hoặc gắn lên website.
          Khách nhắn cho bot là bot trả lời ngay.
        </li>
        <li>
          Gói miễn phí (Basic) giới hạn <b>50 người dùng mỗi bot</b> và <b>3.000 tin nhắn mỗi tháng</b>. Khi cần nhiều hơn,
          nâng gói trong Zalo Bot Creator hoặc chuyển sang Zalo OA.
        </li>
      </Guide>
      <form onSubmit={action} className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-64 flex-1 gap-1.5">
          <Label htmlFor="zb-token">Bot token</Label>
          <Input
            id="zb-token"
            name="botToken"
            type="password"
            autoComplete="off"
            required
            placeholder={channel ? "Dán token mới để đổi bot" : "123456789:abc…"}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} {channel ? "Cập nhật" : "Lưu và kết nối"}
        </Button>
        <div className="basis-full">
          <FormError state={state} />
        </div>
      </form>
    </ChannelShell>
  );
}

// ---------- Website ----------

function WebCard({ channel, appUrl }: { channel?: Extract<ChannelView, { type: "web" }>; appUrl: string }) {
  const [state, action, pending] = useSaveForm(saveWeb);
  const [color, setColor] = useState(channel?.color ?? "#d71f26");
  const snippet = channel
    ? `<script src="${appUrl}/widget.js" data-key="${channel.key}" data-color="${channel.color}" async></script>`
    : "";

  return (
    <ChannelShell
      icon={<Globe className="size-5" />}
      iconClass="bg-neutral-900"
      title="Chat trên website"
      description="Nút chat nổi ở góc website, khách nhắn tin và bot trả lời ngay."
      channel={channel}
      extraActions={
        channel && (
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/w/${channel.key}?preview=1`} target="_blank" rel="noreferrer" />}>
            <ExternalLink /> Xem thử
          </Button>
        )
      }
    >
      <form onSubmit={action} className="grid gap-4 md:grid-cols-[1fr_auto_1fr]">
        <div className="grid gap-1.5">
          <Label htmlFor="web-title">Tên hiển thị</Label>
          <Input id="web-title" name="title" defaultValue={channel?.title ?? "HTX Vận tải Vinaduong"} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="web-color">Màu chủ đạo</Label>
          <div className="flex gap-2">
            <input
              type="color"
              aria-label="Chọn màu"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-9 w-10 cursor-pointer rounded-md border p-1"
            />
            <Input id="web-color" name="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-28 font-mono" />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="web-origins">Website được phép nhúng</Label>
          <Input
            id="web-origins"
            name="allowedOrigins"
            defaultValue={channel?.allowedOrigins.join(", ")}
            placeholder="vinaduong.vn (để trống = mọi website)"
          />
        </div>
        <div className="flex items-center gap-3 md:col-span-3">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} {channel ? "Lưu thay đổi" : "Tạo khung chat"}
          </Button>
          <FormError state={state} />
        </div>
      </form>
      {channel && (
        <CopyField
          label="Mã nhúng"
          value={snippet}
          hint="Dán đoạn mã này vào trước thẻ </body> của website (hoặc mục “Chèn mã” trong WordPress/Hostinger Website Builder)."
        />
      )}
    </ChannelShell>
  );
}
