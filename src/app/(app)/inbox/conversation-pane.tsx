"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Bot, CheckCheck, GraduationCap, Hand, Loader2, Pencil, Phone, SendHorizontal, UserRoundPlus, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { QaFormDialog } from "@/components/qa-form-dialog";
import type { ConversationDetail } from "@/lib/inbox";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import { INTENT_LABELS, LEAD_STATUS_COLORS, LEAD_STATUS_LABELS, type LeadStatus } from "@/lib/labels";
import { createQa } from "../train/qa/actions";
import { markRead, sendStaffReply, setConversationStatus, setIntent, updateContact } from "./actions";
import { ContactAvatar, EnglishBadge, clockTime, contactDisplayName, usePolling } from "./parts";
import { resolveLang } from "@/lib/lang";

type Msg = ConversationDetail["messages"][number];

export function ConversationPane({
  id,
  currentUserId,
  onBack,
  onChanged,
  backIcon,
}: {
  id: string;
  currentUserId: string;
  onBack: () => void;
  onChanged: () => void;
  backIcon: ReactNode;
}) {
  const [data, setData] = useState<ConversationDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, start] = useTransition();
  const [correcting, setCorrecting] = useState<{ msg: Msg; question: string } | null>(null);
  const [editingContact, setEditingContact] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/inbox/${id}`, { cache: "no-store" });
    if (res.status === 404) return setMissing(true);
    if (!res.ok) return;
    const d = (await res.json()) as ConversationDetail;
    setData(d);
    if (d.unreadCount > 0) void markRead(id).then(onChanged);
  }, [id, onChanged]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải hội thoại khi mở
    void load();
  }, [load]);
  usePolling(load, 6000);

  useEffect(() => {
    const n = data?.messages.length ?? 0;
    if (n !== lastCount.current) {
      bottomRef.current?.scrollIntoView({ block: "end", behavior: lastCount.current ? "smooth" : "auto" });
      lastCount.current = n;
    }
  }, [data]);

  if (missing) {
    return <div className="grid h-full place-items-center text-sm text-muted-foreground">Không tìm thấy hội thoại</div>;
  }
  if (!data) {
    return (
      <div className="grid h-full place-items-center">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const name = contactDisplayName({
    contactName: data.contact?.name ?? null,
    contactPhone: data.contact?.phone,
    contactExternalId: data.contact?.externalId,
  });
  const mine = data.assigned?.id === currentUserId;

  function changeStatus(status: "bot" | "human" | "closed") {
    start(async () => {
      const r = await setConversationStatus(id, status);
      if (r.ok) {
        if (r.message) toast.success(r.message);
        await load();
        onChanged();
      } else toast.error(r.error);
    });
  }

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const r = await sendStaffReply(id, body);
    setSending(false);
    if (r.ok) {
      setText("");
      await load();
      onChanged();
    } else toast.error(r.error);
  }

  function questionBefore(msg: Msg) {
    const idx = data!.messages.findIndex((m) => m.id === msg.id);
    const prev = data!.messages
      .slice(0, idx)
      .reverse()
      .find((m) => m.role === "user");
    return prev?.content ?? "";
  }

  // Ngôn ngữ khách: xét các tin gần nhất của khách (mới nhất trước), mặc định tiếng Việt.
  const customerLang = resolveLang(
    data.messages
      .filter((m) => m.role === "user")
      .slice(-6)
      .reverse()
      .map((m) => m.content),
  );

  return (
    <div className="flex h-full flex-col">
      {/* Đầu hội thoại */}
      <header className="flex flex-wrap items-center gap-3 border-b px-3 py-2.5 sm:px-4">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onBack} aria-label="Quay lại">
          {backIcon}
        </Button>
        <ContactAvatar name={name} url={data.contact?.avatarUrl ?? null} channel={data.channel?.type} size={36} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {name}
            {data.contact && (
              <button
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setEditingContact((v) => !v)}
                aria-label="Sửa thông tin khách"
              >
                <Pencil className="size-3.5" />
              </button>
            )}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {data.channel ? CHANNEL_LABELS[data.channel.type] : "Kênh đã xoá"}
            {customerLang === "en" && <EnglishBadge long />}
            {data.contact?.phone && (
              <a href={`tel:${data.contact.phone}`} className="inline-flex items-center gap-1 text-foreground">
                <Phone className="size-3" /> {data.contact.phone}
              </a>
            )}
          </p>
        </div>
        <NativeSelect
          aria-label="Nhóm khách"
          value={data.intent}
          className="h-8 w-auto text-xs"
          onChange={(e) => {
            const v = e.target.value;
            start(async () => {
              const r = await setIntent(id, v);
              if (r.ok) {
                await load();
                onChanged();
              } else toast.error(r.error);
            });
          }}
        >
          {Object.entries(INTENT_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
        <div className="flex gap-1.5">
          {(data.status === "bot" || data.status === "waiting") && (
            <Button size="sm" onClick={() => changeStatus("human")} disabled={busy}>
              <Hand /> Tiếp nhận
            </Button>
          )}
          {data.status === "waiting" && (
            <Button size="sm" variant="outline" onClick={() => changeStatus("bot")} disabled={busy}>
              <Bot /> Để bot xử lý
            </Button>
          )}
          {data.status === "human" && (
            <Button size="sm" variant="outline" onClick={() => changeStatus("bot")} disabled={busy}>
              <Bot /> Trả cho bot
            </Button>
          )}
          {data.status !== "closed" ? (
            <Button size="sm" variant="ghost" onClick={() => changeStatus("closed")} disabled={busy}>
              <CheckCheck /> Đóng
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => changeStatus("bot")} disabled={busy}>
              Mở lại
            </Button>
          )}
        </div>
      </header>

      {editingContact && data.contact && (
        <ContactEditor
          contactId={data.contact.id}
          initial={{ name: data.contact.name ?? "", phone: data.contact.phone ?? "" }}
          onDone={async () => {
            setEditingContact(false);
            await load();
            onChanged();
          }}
        />
      )}

      {data.lead && <LeadStrip lead={data.lead} />}
      {data.referrer && (
        <div className="border-b bg-violet-50 px-4 py-1.5 text-xs text-violet-900">
          🤝 Khách đến từ link giới thiệu của <b>{data.referrer.name}</b> ({data.referrer.code}). Chốt đơn thì nhập giá trị đơn ở
          Khách tiềm năng để tính hoa hồng.
        </div>
      )}

      {/* Tin nhắn */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-muted/30 px-3 py-4 sm:px-6">
        {data.messages.map((m) => {
          if (m.role === "system") {
            return (
              <p key={m.id} className="mx-auto w-fit max-w-[90%] rounded-full bg-muted px-3 py-1 text-center text-[11px] text-muted-foreground">
                {m.content} · {clockTime(m.createdAt)}
              </p>
            );
          }
          const incoming = m.role === "user";
          return (
            <div key={m.id} className={cn("group flex flex-col", incoming ? "items-start" : "items-end")}>
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap shadow-sm",
                  incoming && "rounded-tl-sm bg-background",
                  m.role === "bot" && "rounded-tr-sm bg-neutral-800 text-white",
                  m.role === "staff" && "rounded-tr-sm bg-primary text-primary-foreground",
                )}
              >
                {m.content}
              </div>
              <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
                {m.role === "bot" && (
                  <span className="inline-flex items-center gap-1">
                    <Bot className="size-3" /> Bot{m.sourceCount ? ` · ${m.sourceCount} nguồn` : ""}
                  </span>
                )}
                {m.role === "staff" && <span>{m.authorName ?? "Nhân viên"}</span>}
                <span>{clockTime(m.createdAt)}</span>
                {m.role === "bot" && (
                  <button
                    className="inline-flex items-center gap-1 font-medium text-primary opacity-70 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    onClick={() => setCorrecting({ msg: m, question: questionBefore(m) })}
                  >
                    <GraduationCap className="size-3" /> Sửa & dạy bot
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Ô trả lời */}
      <div className="border-t bg-background p-3">
        {data.status === "bot" && (
          <p className="mb-2 text-xs text-muted-foreground">
            Bot đang tự trả lời. Khi bạn gửi tin nhắn, bot sẽ tạm dừng trên hội thoại này.
          </p>
        )}
        {data.status === "waiting" && (
          <p className="mb-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
            Khách đang chờ nhân viên. Bot vẫn trả lời cho tới khi bạn bấm <b>Tiếp nhận</b> hoặc gửi tin nhắn.
          </p>
        )}
        {data.status === "human" && data.assigned && !mine && (
          <p className="mb-2 text-xs text-amber-700">{data.assigned.name} đang xử lý hội thoại này.</p>
        )}
        {!data.channel ? (
          <p className="text-sm text-muted-foreground">Kênh của hội thoại này đã bị xoá, không thể trả lời.</p>
        ) : (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder={
                customerLang === "en"
                  ? `Khách nói tiếng Anh — trả lời bằng tiếng Anh qua ${CHANNEL_LABELS[data.channel.type]}…`
                  : `Trả lời qua ${CHANNEL_LABELS[data.channel.type]}… (Enter để gửi, Shift+Enter xuống dòng)`
              }
              className="max-h-40 min-h-10 resize-none"
            />
            <Button type="submit" size="icon" className="size-10 shrink-0" disabled={!text.trim() || sending} aria-label="Gửi">
              {sending ? <Loader2 className="animate-spin" /> : <SendHorizontal />}
            </Button>
          </form>
        )}
      </div>

      <QaFormDialog
        title="Sửa câu trả lời của bot"
        description="Nhập câu trả lời đúng. Hệ thống lưu thành cặp hỏi – đáp mẫu và bot dùng ngay cho các câu hỏi tương tự. Tin nhắn đã gửi cho khách không thay đổi."
        submitLabel="Lưu & dạy bot"
        open={!!correcting}
        onOpenChange={(o) => !o && setCorrecting(null)}
        initial={correcting ? { question: correcting.question, answer: correcting.msg.content } : undefined}
        onSubmit={(v) => createQa({ ...v, source: "correction", sourceMessageId: correcting!.msg.id })}
      />
    </div>
  );
}

function LeadStrip({ lead }: { lead: NonNullable<ConversationDetail["lead"]> }) {
  const entries = Object.entries(lead.data ?? {});
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b bg-primary/5 px-4 py-2 text-xs">
      <Link href="/leads" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
        <UserRoundPlus className="size-3.5" /> Khách tiềm năng
      </Link>
      <span className={cn("rounded px-1.5 py-0.5 font-medium", LEAD_STATUS_COLORS[lead.status as LeadStatus])}>
        {LEAD_STATUS_LABELS[lead.status as LeadStatus]}
      </span>
      {entries.slice(0, 5).map(([k, v]) => (
        <span key={k} className="text-muted-foreground">
          {k}: <span className="text-foreground">{String(v)}</span>
        </span>
      ))}
    </div>
  );
}

function ContactEditor({
  contactId,
  initial,
  onDone,
}: {
  contactId: string;
  initial: { name: string; phone: string };
  onDone: () => void;
}) {
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-wrap items-end gap-2 border-b bg-muted/40 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateContact(contactId, v);
          if (r.ok) {
            toast.success(r.message);
            onDone();
          } else toast.error(r.error);
        });
      }}
    >
      <div className="grid gap-1">
        <Label htmlFor="ct-name" className="text-xs">Tên khách</Label>
        <Input id="ct-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className="h-8 w-48" />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="ct-phone" className="text-xs">Số điện thoại</Label>
        <Input id="ct-phone" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} className="h-8 w-40" inputMode="tel" />
      </div>
      <Button size="sm" type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Lưu
      </Button>
      <Button size="sm" type="button" variant="ghost" onClick={onDone} aria-label="Huỷ">
        <X />
      </Button>
    </form>
  );
}
