"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Inbox, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { InboxItem } from "@/lib/inbox";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import { EnglishBadge } from "./parts";
import { CONVERSATION_STATUS_LABELS, INTENT_COLORS, INTENT_LABELS, type Intent } from "@/lib/labels";
import { ConversationPane } from "./conversation-pane";
import { ChannelDot, ContactAvatar, contactDisplayName, timeAgo, usePolling } from "./parts";

type Filter = { status: string; channel: string; intent: string; q: string };

const STATUS_TABS = [
  { value: "needs", label: "Cần xử lý" },
  { value: "waiting", label: "Chờ tiếp nhận" },
  { value: "bot", label: "Bot đang trả lời" },
  { value: "closed", label: "Đã đóng" },
  { value: "all", label: "Tất cả" },
];

export function InboxApp({ initialId, currentUserId }: { initialId: string | null; currentUserId: string }) {
  const [filter, setFilter] = useState<Filter>({ status: "all", channel: "all", intent: "all", q: "" });
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [selected, setSelected] = useState<string | null>(initialId);

  const load = useCallback(async () => {
    const sp = new URLSearchParams(filter);
    const res = await fetch(`/api/inbox?${sp}`, { cache: "no-store" });
    if (res.ok) setItems(((await res.json()) as { items: InboxItem[] }).items);
  }, [filter]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu khi đổi bộ lọc
    void load();
  }, [load]);
  usePolling(load, 15_000);

  // Chờ người dùng gõ xong mới tìm.
  useEffect(() => {
    const t = setTimeout(() => setFilter((f) => (f.q === query ? f : { ...f, q: query })), 350);
    return () => clearTimeout(t);
  }, [query]);

  function open(id: string | null) {
    setSelected(id);
    const url = id ? `/inbox?c=${id}` : "/inbox";
    window.history.replaceState(null, "", url);
    if (id) setItems((list) => list?.map((it) => (it.id === id ? { ...it, unreadCount: 0 } : it)) ?? null);
  }

  return (
    <div className="-mx-4 -my-6 flex h-[calc(100svh-3.5rem)] overflow-hidden border-y bg-background sm:-mx-6 lg:-mx-8 lg:-my-8 lg:h-svh lg:border-y-0">
      {/* Danh sách hội thoại */}
      <aside className={cn("flex w-full flex-col border-r md:w-[360px] md:shrink-0", selected && "hidden md:flex")}>
        <div className="space-y-3 border-b p-3">
          <h1 className="px-1 font-heading text-lg font-semibold">Hộp thư</h1>
          <div className="relative">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên, số điện thoại, nội dung…"
              className="pl-8"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {STATUS_TABS.map((t) => (
              <button
                key={t.value}
                onClick={() => setFilter((f) => ({ ...f, status: t.value }))}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                  filter.status === t.value ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/70",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NativeSelect
              aria-label="Lọc theo kênh"
              value={filter.channel}
              onChange={(e) => setFilter((f) => ({ ...f, channel: e.target.value }))}
              className="h-8 text-xs"
            >
              <option value="all">Mọi kênh</option>
              {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label="Lọc theo nhóm khách"
              value={filter.intent}
              onChange={(e) => setFilter((f) => ({ ...f, intent: e.target.value }))}
              className="h-8 text-xs"
            >
              <option value="all">Mọi nhóm khách</option>
              {Object.entries(INTENT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto">
          {items === null && <li className="p-6 text-center text-sm text-muted-foreground">Đang tải…</li>}
          {items?.length === 0 && (
            <li className="flex flex-col items-center gap-2 p-10 text-center text-sm text-muted-foreground">
              <Inbox className="size-8 opacity-40" />
              {filter.status === "needs" || filter.status === "waiting" ? "Không có hội thoại nào cần xử lý" : "Chưa có hội thoại nào"}
            </li>
          )}
          {items?.map((it) => (
            <li key={it.id}>
              <button
                onClick={() => open(it.id)}
                className={cn(
                  "flex w-full gap-3 border-b px-3 py-3 text-left transition-colors hover:bg-muted/50",
                  selected === it.id && "bg-muted",
                )}
              >
                <ContactAvatar name={contactDisplayName(it)} url={it.avatarUrl} channel={it.channelType} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn("truncate text-sm", it.unreadCount > 0 ? "font-semibold" : "font-medium")}>
                      {contactDisplayName(it)}
                    </span>
                    <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{timeAgo(it.lastMessageAt)}</span>
                  </div>
                  <p
                    className={cn(
                      "mt-0.5 truncate text-xs",
                      it.unreadCount > 0 ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {it.previewRole === "bot" ? "Bot: " : it.previewRole === "staff" ? "Bạn: " : ""}
                    {it.preview ?? "…"}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <ChannelDot channel={it.channelType} />
                    {it.status === "waiting" && (
                      <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {CONVERSATION_STATUS_LABELS.waiting}
                      </span>
                    )}
                    {it.status === "human" && (
                      <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                        {it.assignedName ? `${it.assignedName}` : CONVERSATION_STATUS_LABELS.human}
                      </span>
                    )}
                    {it.status === "closed" && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Đã đóng</span>
                    )}
                    {it.lang === "en" && <EnglishBadge />}
                    {it.intent !== "unknown" && (
                      <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", INTENT_COLORS[it.intent as Intent])}>
                        {INTENT_LABELS[it.intent as Intent]}
                      </span>
                    )}
                    {it.unreadCount > 0 && (
                      <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                        {it.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Nội dung hội thoại */}
      <section className={cn("min-w-0 flex-1", !selected && "hidden md:block")}>
        {selected ? (
          <ConversationPane
            key={selected}
            id={selected}
            currentUserId={currentUserId}
            onBack={() => open(null)}
            onChanged={load}
            backIcon={<ArrowLeft />}
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-muted-foreground">
            Chọn một hội thoại để xem
          </div>
        )}
      </section>
    </div>
  );
}
