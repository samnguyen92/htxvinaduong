"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Eye, Search, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PickerModel = {
  id: string;
  name: string;
  promptPrice: number;
  completionPrice: number;
  vision: boolean;
  contextLength: number;
};

/** Model gợi ý: rẻ, nhanh, viết tiếng Việt tốt. Chỉ hiển thị nếu còn trên OpenRouter. */
const RECOMMENDED = [
  "anthropic/claude-haiku-5.5",
  "google/gemini-3.5-flash-lite",
  "openai/gpt-5.6-luna",
  "deepseek/deepseek-v4.1-flash",
  "anthropic/claude-sonnet-5.5",
];

const usd = (n: number) => (n === 0 ? "Miễn phí" : `$${n < 1 ? n.toFixed(2) : n.toFixed(1)}`);

export function ModelPicker({
  name,
  models,
  defaultValue,
  visionOnly,
  placeholder = "Chọn model",
}: {
  name: string;
  models: PickerModel[];
  defaultValue?: string | null;
  visionOnly?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(defaultValue ?? "");
  const [q, setQ] = useState("");

  const available = useMemo(() => (visionOnly ? models.filter((m) => m.vision) : models), [models, visionOnly]);
  const selected = available.find((m) => m.id === value) ?? models.find((m) => m.id === value);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = needle
      ? available.filter((m) => m.id.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle))
      : available;
    const rec = RECOMMENDED.map((id) => filtered.find((m) => m.id === id)).filter(Boolean) as PickerModel[];
    const rest = filtered.filter((m) => !RECOMMENDED.includes(m.id));
    return { rec, rest: rest.slice(0, 200), total: rest.length };
  }, [available, q]);

  function pick(id: string) {
    setValue(id);
    setOpen(false);
    setQ("");
  }

  const Row = ({ m, star }: { m: PickerModel; star?: boolean }) => (
    <button
      type="button"
      onClick={() => pick(m.id)}
      className={cn(
        "flex w-full items-start gap-3 rounded-md px-3 py-2 text-left hover:bg-muted",
        m.id === value && "bg-primary/5",
      )}
    >
      <Check className={cn("mt-0.5 size-4 shrink-0 text-primary", m.id !== value && "invisible")} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {star && <Star className="size-3.5 fill-amber-400 text-amber-400" />}
          <span className="truncate">{m.name}</span>
          {m.vision && (
            <Badge variant="secondary" className="h-4 gap-0.5 px-1 text-[10px]">
              <Eye className="size-2.5" /> ảnh
            </Badge>
          )}
        </span>
        <span className="block truncate font-mono text-xs text-muted-foreground">{m.id}</span>
      </span>
      <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        <span className="block">vào {usd(m.promptPrice)}</span>
        <span className="block">ra {usd(m.completionPrice)}</span>
      </span>
    </button>
  );

  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={<Button type="button" variant="outline" className="h-auto w-full justify-between py-2 text-left font-normal" />}
        >
          {selected ? (
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{selected.name}</span>
              <span className="block truncate font-mono text-xs text-muted-foreground">
                {selected.id} · ${selected.promptPrice.toFixed(2)} / ${selected.completionPrice.toFixed(2)} mỗi 1 triệu token
              </span>
            </span>
          ) : value ? (
            <span className="font-mono text-sm">{value}</span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </DialogTrigger>
        <DialogContent className="flex max-h-[85svh] flex-col gap-3 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{visionOnly ? "Chọn model đọc ảnh" : "Chọn model"}</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo tên, ví dụ: claude, gemini, gpt…"
              className="h-9 pl-8"
            />
          </div>
          <p className="text-xs text-muted-foreground">Giá tính bằng USD cho mỗi 1 triệu token (vào / ra).</p>
          <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
            {list.rec.length > 0 && (
              <>
                <p className="px-3 pt-1 pb-1 text-xs font-semibold text-muted-foreground uppercase">Gợi ý</p>
                {list.rec.map((m) => (
                  <Row key={m.id} m={m} star />
                ))}
                <p className="px-3 pt-3 pb-1 text-xs font-semibold text-muted-foreground uppercase">Tất cả</p>
              </>
            )}
            {list.rest.map((m) => (
              <Row key={m.id} m={m} />
            ))}
            {list.total > list.rest.length && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Còn {list.total - list.rest.length} model khác. Gõ từ khoá để thu hẹp.
              </p>
            )}
            {list.rec.length + list.rest.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Không tìm thấy model phù hợp</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
