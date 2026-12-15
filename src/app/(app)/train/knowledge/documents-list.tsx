"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  Trash2,
  Type,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteDocument, getDocumentContent, reprocessDocument } from "./actions";

type Doc = {
  id: string;
  title: string;
  source: "file" | "url" | "text";
  sourceUrl: string | null;
  status: "pending" | "processing" | "ready" | "error";
  error: string | null;
  chunkCount: number;
  charCount: number;
  createdAt: string;
};

const SOURCE_ICON = { file: FileText, url: Globe, text: Type };
const dtf = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const nf = new Intl.NumberFormat("vi-VN");

function Status({ doc }: { doc: Doc }) {
  if (doc.status === "ready")
    return (
      <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
        <CheckCircle2 className="size-3.5" /> Sẵn sàng · {doc.chunkCount} đoạn
      </span>
    );
  if (doc.status === "error")
    return (
      <span className="inline-flex items-start gap-1 text-xs text-destructive">
        <AlertCircle className="mt-px size-3.5 shrink-0" /> {doc.error ?? "Lỗi xử lý"}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Loader2 className="size-3.5 animate-spin" /> Đang xử lý…
    </span>
  );
}

export function DocumentsList({ docs }: { docs: Doc[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [viewing, setViewing] = useState<{ title: string; content: string } | null>(null);
  const busy = docs.some((d) => d.status === "pending" || d.status === "processing");

  // Tự làm mới khi còn tài liệu đang xử lý.
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [busy, router]);

  function run(fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  }

  function view(id: string) {
    startTransition(async () => {
      const doc = await getDocumentContent(id);
      if (doc) setViewing(doc);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Tài liệu của bot <span className="font-normal text-muted-foreground">({docs.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="px-0">
        {docs.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            Chưa có tài liệu nào. Hãy thêm bảng giá, điều kiện gia nhập HTX, thủ tục thuê xe… để bot trả lời chính xác.
          </p>
        ) : (
          <ul className="divide-y">
            {docs.map((d) => {
              const Icon = SOURCE_ICON[d.source];
              return (
                <li key={d.id} className="flex items-start gap-3 px-6 py-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-muted">
                    <Icon className="size-4 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{d.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {d.sourceUrl === "catalog:website"
                        ? "Tự tạo từ Website → Dịch vụ / Sản phẩm · "
                        : d.sourceUrl
                          ? `${d.sourceUrl} · `
                          : ""}
                      {nf.format(d.charCount)} ký tự · {dtf.format(new Date(d.createdAt))}
                    </p>
                    <div className="mt-1">
                      <Status doc={d} />
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="ghost" size="icon" disabled={pending} aria-label="Thao tác" />}
                    >
                      <MoreHorizontal />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onClick={() => view(d.id)}>
                        <Eye /> Xem nội dung
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => run(() => reprocessDocument(d.id))}>
                        <RefreshCw /> Xử lý lại
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => {
                          if (confirm(`Xoá tài liệu "${d.title}"? Bot sẽ không dùng tài liệu này nữa.`))
                            run(() => deleteDocument(d.id));
                        }}
                      >
                        <Trash2 /> Xoá
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="flex max-h-[85svh] flex-col sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="pr-8">{viewing?.title}</DialogTitle>
          </DialogHeader>
          <pre className="min-h-0 flex-1 overflow-y-auto rounded-md bg-muted p-4 font-sans text-sm whitespace-pre-wrap">
            {viewing?.content}
          </pre>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
