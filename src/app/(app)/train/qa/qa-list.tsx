"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, History, Loader2, MoreHorizontal, Pencil, RotateCcw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { QaFormDialog } from "@/components/qa-form-dialog";
import { deleteQa, getRevisions, restoreRevision, setQaActive, updateQa } from "./actions";

type Item = {
  id: string;
  question: string;
  answer: string;
  source: "manual" | "correction" | "image_import";
  active: boolean;
  indexed: boolean;
  updatedAt: string;
  author: string | null;
};

type Revision = Awaited<ReturnType<typeof getRevisions>>[number];

const SOURCE_LABEL: Record<Item["source"], string> = {
  manual: "Nhập tay",
  correction: "Sửa từ chat",
  image_import: "Từ ảnh chụp",
};

const dtf = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

export function QaList({ items }: { items: Item[] }) {
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [editing, setEditing] = useState<Item | null>(null);
  const [history, setHistory] = useState<{ item: Item; revisions: Revision[] } | null>(null);
  const [pending, start] = useTransition();

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter(
      (it) =>
        (!source || it.source === source) &&
        (!needle || it.question.toLowerCase().includes(needle) || it.answer.toLowerCase().includes(needle)),
    );
  }, [items, q, source]);

  function run(fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) {
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  }

  function openHistory(item: Item) {
    start(async () => setHistory({ item, revisions: await getRevisions(item.id) }));
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-background px-6 py-14 text-center">
        <p className="font-medium">Chưa có cặp hỏi – đáp nào</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Thêm các câu khách hay hỏi kèm câu trả lời chuẩn, hoặc tải ảnh chụp đoạn chat mẫu để AI tự tách. Khi chat thử,
          bấm &quot;Sửa câu trả lời&quot; cũng sẽ tạo cặp mới ở đây.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm câu hỏi hoặc câu trả lời…" className="h-9 bg-background pl-8" />
        </div>
        <NativeSelect value={source} onChange={(e) => setSource(e.target.value)} className="h-9 bg-background sm:w-48">
          <option value="">Tất cả nguồn</option>
          {Object.entries(SOURCE_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </div>

      <p className="mb-2 text-xs text-muted-foreground">
        {filtered.length} / {items.length} cặp · {items.filter((i) => i.active).length} đang dùng
      </p>

      <ul className="grid gap-3">
        {filtered.map((it) => (
          <li key={it.id} className={`rounded-xl border bg-background p-4 ${it.active ? "" : "opacity-60"}`}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  <span className="mr-1.5 text-primary">Hỏi:</span>
                  {it.question}
                </p>
                <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">
                  <span className="mr-1.5 font-medium text-foreground">Đáp:</span>
                  {it.answer}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary">{SOURCE_LABEL[it.source]}</Badge>
                  {!it.indexed && (
                    <Badge variant="outline" className="gap-1 border-amber-300 text-amber-700">
                      <AlertTriangle className="size-3" /> Chưa có chỉ mục
                    </Badge>
                  )}
                  <span>
                    {it.author ?? "—"} · {dtf.format(new Date(it.updatedAt))}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Switch
                  checked={it.active}
                  onCheckedChange={(v) => run(() => setQaActive(it.id, v))}
                  aria-label={it.active ? "Tắt" : "Bật"}
                  disabled={pending}
                />
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Thao tác" disabled={pending} />}>
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => setEditing(it)}>
                      <Pencil /> Chỉnh sửa
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openHistory(it)}>
                      <History /> Lịch sử chỉnh sửa
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => confirm("Xoá cặp hỏi – đáp này?") && run(() => deleteQa(it.id))}
                    >
                      <Trash2 /> Xoá
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <QaFormDialog
        title="Chỉnh sửa cặp hỏi – đáp"
        description="Phiên bản cũ được giữ lại trong lịch sử, có thể khôi phục."
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        initial={editing ?? undefined}
        onSubmit={(v) => updateQa(editing!.id, v)}
      />

      <Dialog open={!!history} onOpenChange={(o) => !o && setHistory(null)}>
        <DialogContent className="flex max-h-[85svh] flex-col sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Lịch sử chỉnh sửa</DialogTitle>
          </DialogHeader>
          <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto">
            {history?.revisions.map((r, i) => (
              <li key={r.id} className="rounded-lg border p-3 text-sm">
                <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {i === 0 && <Badge className="mr-2">Hiện tại</Badge>}
                    {r.note} · {r.editor ?? "—"} · {dtf.format(new Date(r.createdAt))}
                  </span>
                  {i > 0 && (
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          const res = await restoreRevision(r.id);
                          if (res.ok) {
                            toast.success(res.message);
                            setHistory(null);
                          } else toast.error(res.error);
                        })
                      }
                    >
                      {pending ? <Loader2 className="animate-spin" /> : <RotateCcw />} Khôi phục
                    </Button>
                  )}
                </div>
                <p className="font-medium">{r.question}</p>
                <p className="mt-1 whitespace-pre-line text-muted-foreground">{r.answer}</p>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
