"use client";

import { useState, useTransition, type ReactElement } from "react";
import { Loader2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Result = { ok: true; message?: string } | { ok: false; error: string };

/**
 * Hộp thoại nhập/sửa cặp hỏi – đáp. Dùng chung cho trang Cặp hỏi – đáp và nút "Sửa câu trả lời" ở Chat thử.
 * Truyền `open`/`onOpenChange` để điều khiển từ ngoài, hoặc `trigger` để tự mở.
 */
export function QaFormDialog({
  title,
  description,
  initial,
  submitLabel = "Lưu",
  onSubmit,
  trigger,
  open: openProp,
  onOpenChange,
}: {
  title: string;
  description?: string;
  initial?: { question: string; answer: string };
  submitLabel?: string;
  onSubmit: (v: { question: string; answer: string }) => Promise<Result>;
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = onOpenChange ?? setOpenState;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null); }}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {/* key: làm mới giá trị mặc định mỗi lần mở với dữ liệu khác */}
        <form
          key={`${open}-${initial?.question}-${initial?.answer}`}
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const v = { question: String(fd.get("question") ?? ""), answer: String(fd.get("answer") ?? "") };
            start(async () => {
              const res = await onSubmit(v);
              if (res.ok) {
                toast.success(res.message ?? "Đã lưu");
                setOpen(false);
              } else setError(res.error);
            });
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="qa-question">Khách hỏi</Label>
            <Textarea
              id="qa-question"
              name="question"
              rows={3}
              defaultValue={initial?.question}
              placeholder="Ví dụ: Thủ tục gia nhập HTX cần những giấy tờ gì?"
              required
            />
            <p className="text-xs text-muted-foreground">
              Viết theo cách khách hay hỏi. Bot sẽ nhận ra cả những câu có cùng ý.
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="qa-answer">Câu trả lời đúng</Label>
            <Textarea
              id="qa-answer"
              name="answer"
              rows={7}
              defaultValue={initial?.answer}
              placeholder="Câu trả lời bot nên dùng…"
              required
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
