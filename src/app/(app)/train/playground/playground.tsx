"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  AlertCircle,
  Bot,
  BookOpen,
  ChevronDown,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  SendHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QaFormDialog } from "@/components/qa-form-dialog";
import { cn } from "@/lib/utils";
import { createQa } from "../qa/actions";
import {
  regenerateMessage,
  replyToLast,
  sendTestMessage,
  startTestConversation,
  type ChatMsg,
} from "./actions";

const SUGGESTIONS = [
  "Mình muốn thuê xe 7 chỗ để chạy dịch vụ, giá thuê thế nào?",
  "Xe của tôi muốn gia nhập HTX thì cần thủ tục gì?",
  "Công ty tôi cần thuê 5 xe 16 chỗ đưa đón nhân viên hằng ngày",
];

function Sources({ msg }: { msg: ChatMsg }) {
  const [open, setOpen] = useState(false);
  if (!msg.sources.length) {
    return msg.model ? (
      <span className="inline-flex items-center gap-1 text-amber-700">
        <AlertCircle className="size-3" /> Không dựa trên tài liệu nào
      </span>
    ) : null;
  }
  return (
    <span className="contents">
      <button type="button" onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 hover:text-foreground">
        <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
        {msg.sources.length} nguồn
      </button>
      {open && (
        <ul className="mt-2 grid w-full basis-full gap-1.5">
          {msg.sources.map((s) => (
            <li key={s.id} className="rounded-md border bg-background px-2.5 py-1.5">
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                {s.type === "qa" ? (
                  <ListChecks className="size-3 text-primary" />
                ) : (
                  <BookOpen className="size-3 text-primary" />
                )}
                {s.type === "qa" ? "Cặp hỏi – đáp" : s.title}
                <span className="ml-auto font-normal tabular-nums">{Math.round(s.score * 100)}%</span>
              </p>
              <p className="mt-0.5 line-clamp-2">{s.type === "qa" ? s.question : s.excerpt}</p>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

export function Playground({
  botName,
  model,
  initialConversationId,
  initialMessages,
}: {
  botName: string;
  model: string;
  initialConversationId: string | null;
  initialMessages: ChatMsg[];
}) {
  const [conversationId, setConversationId] = useState(initialConversationId);
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [regenerating, setRegenerating] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState<{ msg: ChatMsg; question: string } | null>(null);
  const [, start] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, thinking, error]);

  async function ensureConversation() {
    if (conversationId) return conversationId;
    const res = await startTestConversation();
    setConversationId(res.conversationId);
    setMessages(res.messages);
    return res.conversationId;
  }

  function newConversation() {
    start(async () => {
      const res = await startTestConversation();
      setConversationId(res.conversationId);
      setMessages(res.messages);
      setError(null);
      inputRef.current?.focus();
    });
  }

  function send(text: string) {
    const content = text.trim();
    if (!content || thinking) return;
    setInput("");
    setError(null);
    // Chỉ có tối đa một tin nhắn đang chờ (nút gửi bị khoá khi bot đang trả lời).
    const tempId = "pending-user-message";
    setMessages((m) => [
      ...m,
      { id: tempId, role: "user", content, sources: [], model: null, latencyMs: null, costUsd: null, createdAt: "" },
    ]);
    setThinking(true);
    start(async () => {
      const convId = await ensureConversation();
      const res = await sendTestMessage(convId, content);
      setThinking(false);
      setMessages((m) => {
        const without = m.filter((x) => x.id !== tempId);
        if (res.ok) return [...without, res.userMessage, res.botMessage];
        return res.userMessage ? [...without, res.userMessage] : without;
      });
      if (!res.ok) setError(res.error);
    });
  }

  function retryLast() {
    if (!conversationId) return;
    setError(null);
    setThinking(true);
    start(async () => {
      const res = await replyToLast(conversationId);
      setThinking(false);
      if (res.ok) setMessages((m) => [...m, res.message]);
      else setError(res.error);
    });
  }

  function regenerate(id: string) {
    setRegenerating(id);
    start(async () => {
      const res = await regenerateMessage(id);
      setRegenerating(null);
      if (res.ok) setMessages((m) => m.map((x) => (x.id === id ? res.message : x)));
      else toast.error(res.error);
    });
  }

  function openCorrection(msg: ChatMsg) {
    const idx = messages.findIndex((m) => m.id === msg.id);
    const question = [...messages.slice(0, idx)].reverse().find((m) => m.role === "user")?.content ?? "";
    setCorrecting({ msg, question });
  }

  const lastIsUser = messages.at(-1)?.role === "user";

  return (
    <div className="flex h-[calc(100svh-13rem)] min-h-[480px] flex-col overflow-hidden rounded-xl border bg-background lg:h-[calc(100svh-12rem)]">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
          <Bot className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{botName}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">{model}</p>
        </div>
        <Button variant="outline" size="sm" onClick={newConversation}>
          <Plus /> Cuộc trò chuyện mới
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-muted/30 px-4 py-5">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {messages.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm text-muted-foreground">Thử bắt đầu bằng một trong các câu sau:</p>
              <div className="mt-4 flex flex-col items-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border bg-background px-4 py-2 text-sm hover:border-primary/50 hover:bg-primary/5"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm whitespace-pre-wrap text-primary-foreground">
                  {m.content}
                </p>
              </div>
            ) : (
              <div key={m.id} className="flex gap-2.5">
                <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-brand-black text-white">
                  <Bot className="size-4" />
                </span>
                <div className="max-w-[85%] min-w-0">
                  <div
                    className={cn(
                      "rounded-2xl rounded-tl-sm border bg-background px-4 py-2.5 text-sm whitespace-pre-wrap shadow-xs",
                      regenerating === m.id && "animate-pulse opacity-60",
                    )}
                  >
                    {m.content}
                  </div>
                  {m.model && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => openCorrection(m)}
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        <Pencil className="size-3" /> Sửa câu trả lời
                      </button>
                      <button
                        type="button"
                        onClick={() => regenerate(m.id)}
                        disabled={!!regenerating}
                        className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-50"
                      >
                        <RefreshCw className={cn("size-3", regenerating === m.id && "animate-spin")} /> Thử lại
                      </button>
                      <Sources msg={m} />
                      <span className="tabular-nums">
                        {m.latencyMs != null && `${(m.latencyMs / 1000).toFixed(1)}s`}
                        {m.costUsd != null && ` · $${m.costUsd.toFixed(5)}`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ),
          )}

          {thinking && (
            <div className="flex gap-2.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-black text-white">
                <Bot className="size-4" />
              </span>
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border bg-background px-4 py-2.5 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Đang trả lời…
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p className="flex-1">{error}</p>
              {lastIsUser && (
                <Button size="xs" variant="outline" onClick={retryLast}>
                  Thử lại
                </Button>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <form
        className="flex items-end gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <Textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder="Nhập tin nhắn như khách hàng… (Enter để gửi, Shift+Enter xuống dòng)"
          rows={1}
          className="max-h-32 min-h-10 resize-none"
        />
        <Button type="submit" size="icon-lg" disabled={!input.trim() || thinking} aria-label="Gửi">
          <SendHorizontal />
        </Button>
      </form>

      <QaFormDialog
        title="Sửa câu trả lời"
        description="Nhập câu trả lời đúng. Hệ thống lưu thành cặp hỏi – đáp mẫu và bot sẽ dùng ngay cho các câu hỏi tương tự."
        submitLabel="Lưu & dạy bot"
        open={!!correcting}
        onOpenChange={(o) => !o && setCorrecting(null)}
        initial={correcting ? { question: correcting.question, answer: correcting.msg.content } : undefined}
        onSubmit={async (v) => {
          const msg = correcting!.msg;
          const res = await createQa({ ...v, source: "correction", sourceMessageId: msg.id });
          // Sinh lại câu trả lời để kiểm tra bot đã học đúng chưa.
          if (res.ok) setTimeout(() => regenerate(msg.id), 0);
          return res;
        }}
      />
    </div>
  );
}
