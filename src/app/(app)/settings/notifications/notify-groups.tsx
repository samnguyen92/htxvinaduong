"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Link2, Loader2, Send, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import { INTENT_LABELS, NOTIFY_EVENT_LABELS, NOTIFY_EVENTS } from "@/lib/labels";
import { createGroupLinkCode, deleteNotifyGroup, testNotifyGroup, updateNotifyGroup } from "./actions";

export type GroupView = {
  id: string;
  /** Nền tảng của nhóm: nhóm Telegram hoặc nhóm Zalo (Zalo Bot). */
  platform: "telegram" | "zalo_bot";
  title: string;
  threadId: string;
  enabled: boolean;
  hidePhone: boolean;
  events: string[];
  intents: string[];
  channelTypes: string[];
  lastSentAt: string | null;
  lastError: string | null;
};

type Props = {
  hasTelegram: boolean;
  hasZaloBot: boolean;
  botUsername: string | null;
  groups: GroupView[];
  link: { code: string; expiresAt: number } | null;
  /** Nhân viên đang hoạt động và đã liên kết Telegram chưa (để bấm Tiếp nhận trong nhóm). */
  staff: { name: string; linked: boolean }[];
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-50",
        active ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {active && <Check className="size-3" />}
      {children}
    </button>
  );
}

/** Bộ lọc dạng chip có mục "Tất cả" (mảng rỗng = tất cả). */
function FilterChips({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: Record<string, string>;
  value: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
}) {
  const toggle = (k: string) => {
    const next = value.includes(k) ? value.filter((x) => x !== k) : [...value, k];
    // Chọn đủ mọi mục cũng là "Tất cả".
    onChange(next.length === Object.keys(options).length ? [] : next);
  };
  return (
    <div className="grid gap-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        <Chip active={value.length === 0} onClick={() => onChange([])} disabled={disabled}>
          Tất cả
        </Chip>
        {Object.entries(options).map(([k, text]) => (
          <Chip key={k} active={value.includes(k)} onClick={() => toggle(k)} disabled={disabled}>
            {text}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function GroupItem({ group }: { group: GroupView }) {
  const router = useRouter();
  const [g, setG] = useState(group);
  const [busy, start] = useTransition();
  const [testing, startTest] = useTransition();

  // Dữ liệu mới từ máy chủ (ví dụ sau khi gửi thử) thì cập nhật lại.
  const [prevGroup, setPrevGroup] = useState(group);
  if (group !== prevGroup) {
    setPrevGroup(group);
    setG(group);
  }

  function save(patch: Partial<Pick<GroupView, "enabled" | "hidePhone" | "events" | "intents" | "channelTypes">>) {
    const prev = g;
    setG({ ...g, ...patch });
    start(async () => {
      const res = await updateNotifyGroup(g.id, patch as Parameters<typeof updateNotifyGroup>[1]);
      if (!res.ok) {
        setG(prev);
        toast.error(res.error);
      }
    });
  }

  function toggleEvent(k: string) {
    const events = g.events.includes(k) ? g.events.filter((x) => x !== k) : [...g.events, k];
    if (!events.length) return toast.error("Chọn ít nhất một loại tin. Muốn ngừng nhận thì tắt nhóm.");
    save({ events });
  }

  function test() {
    startTest(async () => {
      const res = await testNotifyGroup(g.id);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
      router.refresh();
    });
  }

  function remove() {
    if (!confirm(`Gỡ nhóm “${g.title}” khỏi danh sách nhận báo?`)) return;
    start(async () => {
      const res = await deleteNotifyGroup(g.id);
      if (res.ok) toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <li className={cn("grid gap-4 rounded-lg border p-4", !g.enabled && "bg-muted/40")}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            {g.title}
            <Badge variant="secondary">{g.platform === "zalo_bot" ? "Zalo" : "Telegram"}</Badge>
            {g.threadId && <Badge variant="secondary">Chủ đề #{g.threadId}</Badge>}
            {!g.enabled && <Badge variant="outline">Đang tắt</Badge>}
          </p>
          <p className="text-xs text-muted-foreground">
            {g.lastSentAt ? `Gửi thành công gần nhất ${fmt(g.lastSentAt)}` : "Chưa gửi tin nào"}
          </p>
          {g.lastError && <p className="mt-1 text-xs text-destructive">Lỗi lần gửi gần nhất: {g.lastError}</p>}
          {g.platform === "zalo_bot" && (
            <p className="mt-1 text-xs text-muted-foreground">
              Tin báo Zalo không có nút Tiếp nhận: mở hội thoại bằng đường dẫn trong tin. Mỗi tin tính vào hạn mức tin/tháng
              của Zalo Bot (gói miễn phí 3.000 tin).
            </p>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={g.enabled} onCheckedChange={(v) => save({ enabled: v })} disabled={busy} />
          Nhận báo
        </label>
      </div>

      <div className="grid gap-1.5">
        <p className="text-xs font-medium text-muted-foreground">Nhận báo khi</p>
        <div className="flex flex-wrap gap-1.5">
          {NOTIFY_EVENTS.map((k) => (
            <Chip key={k} active={g.events.includes(k)} onClick={() => toggleEvent(k)} disabled={busy}>
              {NOTIFY_EVENT_LABELS[k]}
            </Chip>
          ))}
        </div>
      </div>

      <FilterChips
        label="Nhóm khách"
        options={INTENT_LABELS}
        value={g.intents}
        onChange={(intents) => save({ intents })}
        disabled={busy}
      />
      <FilterChips
        label="Kênh khách nhắn (form đăng ký tư vấn tính là Chat trên website)"
        options={CHANNEL_LABELS}
        value={g.channelTypes}
        onChange={(channelTypes) => save({ channelTypes })}
        disabled={busy}
      />

      <div className="flex flex-wrap items-center gap-3 border-t pt-3">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={g.hidePhone} onCheckedChange={(v) => save({ hidePhone: v })} disabled={busy} />
          Che số điện thoại khách
        </label>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={test} disabled={testing}>
            {testing ? <Loader2 className="animate-spin" /> : <Send />} Gửi thử
          </Button>
          <Button variant="ghost" size="sm" onClick={remove} disabled={busy} aria-label="Gỡ nhóm">
            <Trash2 /> Gỡ
          </Button>
        </div>
      </div>
    </li>
  );
}

/** Lệnh gửi trong nhóm, kèm nút chép. */
function CommandCopy({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <code className="rounded bg-background px-2 py-1 font-mono text-foreground">{command}</code>
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(command).catch(() => {});
          setCopied(true);
        }}
      >
        {copied ? <Check /> : <Copy />} {copied ? "Đã chép" : "Chép"}
      </Button>
    </div>
  );
}

export function NotifyGroups({ hasTelegram, hasZaloBot, botUsername, groups, link: initialLink, staff }: Props) {
  const router = useRouter();
  const [link, setLink] = useState(initialLink);
  const [busy, start] = useTransition();
  const count = useRef(groups.length);

  const [prevLink, setPrevLink] = useState(initialLink);
  if (initialLink !== prevLink) {
    setPrevLink(initialLink);
    setLink(initialLink);
  }

  // Khi có nhóm mới liên kết xong (mã đã dùng) thì báo và ẩn hướng dẫn.
  useEffect(() => {
    if (groups.length > count.current) toast.success("Đã liên kết nhóm mới");
    count.current = groups.length;
  }, [groups.length]);

  // Đang chờ lệnh trong nhóm: tải lại vài giây một lần để thấy nhóm mới.
  useEffect(() => {
    if (!link) return;
    const t = setInterval(() => {
      if (link.expiresAt < Date.now()) setLink(null);
      else router.refresh();
    }, 4000);
    return () => clearInterval(t);
  }, [link, router]);

  const command = link ? `/lienket${botUsername ? `@${botUsername}` : ""} ${link.code}` : "";

  function newCode() {
    start(async () => {
      const res = await createGroupLinkCode();
      if (!res.ok) return void toast.error(res.error);
      setLink({ code: res.code!, expiresAt: res.expiresAt! });
    });
  }

  return (
    <div className="mt-6 grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersRound className="size-4 text-primary" /> Nhóm Telegram / Zalo nhận báo
          </CardTitle>
          <CardDescription>
            Bot Telegram hoặc Zalo Bot gửi tin vào nhóm chat của nhân viên khi khách cần người hỗ trợ, kèm đường dẫn mở thẳng
            hội thoại. Trong nhóm đã liên kết, nhân viên hỏi bot được số liệu thống kê. Có thể
            liên kết nhiều nhóm, mỗi nhóm chọn loại tin, nhóm khách và kênh riêng (ví dụ nhóm Kinh doanh chỉ nhận Công ty
            thuê xe).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {!hasTelegram && !hasZaloBot ? (
            <p className="text-sm text-muted-foreground">
              Cần kết nối bot Telegram hoặc Zalo Bot trước trong{" "}
              <Link href="/settings/channels" className="font-medium text-primary underline-offset-4 hover:underline">
                Cài đặt → Kênh kết nối
              </Link>
              . Có thể dùng chính bot đang trả lời khách.
            </p>
          ) : (
            <>
              {groups.length > 0 && (
                <ul className="grid gap-3">
                  {groups.map((g) => (
                    <GroupItem key={g.id} group={g} />
                  ))}
                </ul>
              )}

              {groups.some((g) => g.platform === "telegram") && (
                <div className="grid gap-1.5 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                  <p>
                    Dưới mỗi tin báo có nút <b>✋ Tiếp nhận</b>. Nhân viên bấm được sau khi liên kết Telegram ở mục{" "}
                    <b>Telegram của bạn</b> phía trên (mỗi người tự làm một lần).
                  </p>
                  <p className="flex flex-wrap gap-1.5">
                    {staff.map((u) => (
                      <Badge key={u.name} variant={u.linked ? "secondary" : "outline"} className={u.linked ? "" : "opacity-60"}>
                        {u.linked ? "✓" : "○"} {u.name}
                      </Badge>
                    ))}
                  </p>
                </div>
              )}

              {link ? (
                <div className="grid gap-3 rounded-lg border border-dashed bg-muted/30 p-4 text-sm">
                  <p className="font-medium">Liên kết nhóm mới</p>
                  {hasTelegram && (
                    <>
                      {hasZaloBot && <p className="text-xs font-medium uppercase text-muted-foreground">Nhóm Telegram</p>}
                      <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
                        <li>
                          Trong Telegram, mở nhóm của nhân viên → <b>Thêm thành viên</b> → tìm{" "}
                          <b>{botUsername ? `@${botUsername}` : "bot của HTX"}</b>. Nếu nhóm chia theo chủ đề (topic), gửi
                          lệnh ở bước 2 trong đúng chủ đề muốn nhận báo.
                        </li>
                        <li>
                          Gửi lệnh này vào nhóm:
                          <CommandCopy command={command} />
                        </li>
                        <li>Bot trả lời “Đã liên kết nhóm” và nhóm hiện ở danh sách trên.</li>
                      </ol>
                      <p className="rounded-md bg-background px-3 py-2 text-muted-foreground">
                        <b className="text-foreground">Muốn nhận báo riêng cho mình, không cần nhóm?</b> Mở chat riêng với{" "}
                        {botUsername ? (
                          <a href={`https://t.me/${botUsername}`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                            @{botUsername}
                          </a>
                        ) : (
                          "bot của HTX"
                        )}{" "}
                        và gửi đúng lệnh trên. Dòng “Cá nhân: tên bạn” sẽ hiện ở danh sách, chọn loại tin như một nhóm.
                      </p>
                    </>
                  )}
                  {hasZaloBot && link && (
                    <>
                      {hasTelegram && <p className="mt-2 text-xs font-medium uppercase text-muted-foreground">Nhóm Zalo</p>}
                      <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
                        <li>
                          Thêm bot vào nhóm Zalo của nhân viên: trong <b>Zalo Bot Creator</b> → chọn bot → <b>Thông tin</b> →
                          chép <b>Link mời vào nhóm</b>, gửi link vào nhóm. <b>Trưởng nhóm</b> bấm link và xác nhận “Thêm Bot
                          vào Nhóm”.
                        </li>
                        <li>
                          Trong nhóm, gõ <b>@</b> rồi chọn bot, sau đó gõ tiếp và gửi (có thể thêm tên nhóm phía sau, ví dụ{" "}
                          <code>lienket {link.code} Nhóm CSKH</code>):
                          <CommandCopy command={`lienket ${link.code}`} />
                        </li>
                        <li>Bot trả lời “Đã liên kết nhóm” và nhóm hiện ở danh sách trên.</li>
                      </ol>
                    </>
                  )}
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" /> Đang chờ lệnh trong nhóm. Mã dùng một lần, hết hạn lúc{" "}
                    {new Date(link.expiresAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}.
                  </p>
                </div>
              ) : (
                <div>
                  <Button variant={groups.length ? "outline" : "default"} onClick={newCode} disabled={busy}>
                    {busy ? <Loader2 className="animate-spin" /> : <Link2 />} Liên kết nhóm mới
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
