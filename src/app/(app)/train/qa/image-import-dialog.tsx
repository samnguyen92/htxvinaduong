"use client";

import { useState, useTransition, type ReactElement } from "react";
import { ArrowLeft, ImageUp, Loader2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { extractPairsFromImages, saveImportedPairs, type ExtractedPair } from "./actions";

type Row = ExtractedPair & { keep: boolean };

export function ImageImportDialog({ trigger }: { trigger: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function reset() {
    previews.forEach((u) => URL.revokeObjectURL(u));
    setFiles([]);
    setPreviews([]);
    setRows(null);
    setError(null);
  }

  function onPick(list: FileList | null) {
    const picked = Array.from(list ?? []).slice(0, 6);
    previews.forEach((u) => URL.revokeObjectURL(u));
    setFiles(picked);
    setPreviews(picked.map((f) => URL.createObjectURL(f)));
    setError(null);
  }

  function extract() {
    const fd = new FormData();
    files.forEach((f) => fd.append("images", f));
    setError(null);
    start(async () => {
      const res = await extractPairsFromImages(fd);
      if (res.ok) setRows(res.pairs.map((p) => ({ ...p, keep: true })));
      else setError(res.error);
    });
  }

  function save() {
    const pairs = (rows ?? []).filter((r) => r.keep).map(({ question, answer }) => ({ question, answer }));
    start(async () => {
      const res = await saveImportedPairs(pairs);
      if (res.ok) {
        toast.success(res.message);
        setOpen(false);
        reset();
      } else setError(res.error);
    });
  }

  const update = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const keepCount = rows?.filter((r) => r.keep).length ?? 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent className="flex max-h-[90svh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Học từ ảnh chụp đoạn chat</DialogTitle>
          <DialogDescription>
            {rows
              ? "Kiểm tra và chỉnh sửa trước khi lưu. Bỏ chọn những cặp không phù hợp."
              : "Tải ảnh chụp màn hình các cuộc trò chuyện mẫu trên Zalo/Messenger. AI sẽ tách thành các cặp hỏi – đáp, thông tin cá nhân của khách được lược bỏ."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!rows ? (
            <div className="grid gap-4">
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors hover:border-primary/50 hover:bg-primary/5">
                <ImageUp className="size-6 text-muted-foreground" />
                <span className="text-sm font-medium">Chọn ảnh chụp màn hình</span>
                <span className="text-xs text-muted-foreground">Tối đa 6 ảnh · PNG, JPG</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => onPick(e.target.files)}
                />
              </label>
              {previews.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {previews.map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src} src={src} alt="" className="aspect-[9/16] w-full rounded-md border object-cover" />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <ul className="grid gap-3">
              {rows.map((r, i) => (
                <li key={i} className={`rounded-lg border p-3 ${r.keep ? "" : "opacity-50"}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={r.keep}
                        onChange={(e) => update(i, { keep: e.target.checked })}
                        className="size-4 accent-primary"
                      />
                      Cặp {i + 1}
                    </label>
                    <Button variant="ghost" size="icon-sm" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="Xoá">
                      <Trash2 />
                    </Button>
                  </div>
                  <div className="grid gap-2">
                    <Textarea
                      value={r.question}
                      rows={2}
                      onChange={(e) => update(i, { question: e.target.value })}
                      aria-label="Câu hỏi"
                    />
                    <Textarea
                      value={r.answer}
                      rows={4}
                      onChange={(e) => update(i, { answer: e.target.value })}
                      aria-label="Câu trả lời"
                      className="bg-muted/40"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          {rows ? (
            <>
              <Button variant="ghost" onClick={() => setRows(null)} disabled={pending}>
                <ArrowLeft /> Chọn ảnh khác
              </Button>
              <Button onClick={save} disabled={pending || keepCount === 0}>
                {pending && <Loader2 className="animate-spin" />}
                Lưu {keepCount} cặp
              </Button>
            </>
          ) : (
            <Button onClick={extract} disabled={pending || files.length === 0}>
              {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {pending ? "Đang đọc ảnh…" : "Tách cặp hỏi – đáp"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
