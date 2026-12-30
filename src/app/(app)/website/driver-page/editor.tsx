"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { itemsToLines, linesToItems, linesToList, type DriverPage } from "@/lib/site/driver-page-shared";
import { resetDriverPage, saveDriverPage } from "./actions";

/** Trang chỉ hiện tiêu đề ưu điểm (mô tả hiện khi rê chuột): nên viết tiêu đề ngắn, đủ ý. */
const ADV_HINT = "Mỗi dòng một mục, “Tiêu đề | Mô tả”. Trang chỉ hiện tiêu đề (mô tả hiện khi rê chuột), nên viết tiêu đề ngắn, đủ ý.";
const STEP_HINT = "Mỗi dòng một bước, “Tiêu đề | Mô tả ngắn” (một dòng). Viết {deposit} để chèn số tiền cọc.";

function toForm(p: DriverPage) {
  return {
    enabled: p.enabled,
    heroTitle: p.heroTitle,
    heroText: p.heroText,
    advantages: itemsToLines(p.advantages),
    steps: itemsToLines(p.steps),
    driverDocs: p.driverDocs.join("\n"),
    carDocs: p.carDocs.join("\n"),
    deposit: p.deposit ? p.deposit.toLocaleString("vi-VN") : "0",
    depositNote: p.depositNote,
    apps: p.apps.join("\n"),
    faq: itemsToLines(p.faq),
  };
}

function Area({ id, label, hint, rows, value, onChange }: { id: string; label: string; hint?: string; rows: number; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className="font-mono text-[13px]" />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function DriverPageEditor({ initial }: { initial: DriverPage }) {
  const router = useRouter();
  const [v, setV] = useState(() => toForm(initial));
  const [busy, start] = useTransition();
  const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));

  function save() {
    start(async () => {
      const r = await saveDriverPage({
        enabled: v.enabled,
        heroTitle: v.heroTitle,
        heroText: v.heroText,
        advantages: linesToItems(v.advantages),
        steps: linesToItems(v.steps),
        driverDocs: linesToList(v.driverDocs),
        carDocs: linesToList(v.carDocs),
        deposit: Number(v.deposit.replace(/\D/g, "")) || 0,
        depositNote: v.depositNote,
        apps: linesToList(v.apps),
        faq: linesToItems(v.faq),
      });
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Đầu trang</CardTitle>
          <CardDescription>Tắt trang thì website ẩn trang này và mục “Đăng ký tài xế” trong menu.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <label className="flex items-center gap-3 text-sm font-medium">
            <Switch checked={v.enabled} onCheckedChange={(enabled) => set({ enabled })} aria-label="Bật trang" />
            {v.enabled ? "Trang đang bật" : "Trang đang tắt"}
          </label>
          <div className="grid gap-1.5">
            <Label htmlFor="dp-title">Tiêu đề</Label>
            <Input id="dp-title" value={v.heroTitle} onChange={(e) => set({ heroTitle: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dp-text">Mô tả ngắn</Label>
            <Textarea id="dp-text" rows={2} value={v.heroText} onChange={(e) => set({ heroText: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ưu điểm và quy trình</CardTitle>
          <CardDescription>4 ưu điểm đầu tiên cũng hiện ở khung tóm tắt đầu trang.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Area id="dp-adv" label="Ưu điểm của HTX" rows={7} hint={ADV_HINT} value={v.advantages} onChange={(advantages) => set({ advantages })} />
          <Area id="dp-steps" label="Các bước đăng ký" rows={5} hint={STEP_HINT} value={v.steps} onChange={(steps) => set({ steps })} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Hồ sơ và đặt cọc</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Area id="dp-ddocs" label="Giấy tờ tài xế" rows={6} hint="Mỗi dòng một giấy tờ." value={v.driverDocs} onChange={(driverDocs) => set({ driverDocs })} />
          <Area id="dp-cdocs" label="Giấy tờ xe (nếu có xe riêng)" rows={6} hint="Để trống để ẩn mục này." value={v.carDocs} onChange={(carDocs) => set({ carDocs })} />
          <div className="grid gap-1.5">
            <Label htmlFor="dp-deposit">Tiền đặt cọc (đ)</Label>
            <Input
              id="dp-deposit"
              inputMode="numeric"
              value={v.deposit}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, "")) || 0;
                set({ deposit: n.toLocaleString("vi-VN") });
              }}
            />
            <p className="text-xs text-muted-foreground">Nhập 0 để không nhắc tới đặt cọc.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dp-dnote">Ghi chú về đặt cọc</Label>
            <Textarea id="dp-dnote" rows={3} value={v.depositNote} onChange={(e) => set({ depositNote: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Form và hỏi đáp</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[1fr_2fr]">
          <Area id="dp-apps" label="Các app cho tài xế chọn" rows={5} hint="Mỗi dòng một app. Để trống để ẩn câu hỏi này." value={v.apps} onChange={(apps) => set({ apps })} />
          <Area id="dp-faq" label="Câu hỏi thường gặp" rows={7} hint="Mỗi dòng một câu, viết “Câu hỏi | Trả lời”." value={v.faq} onChange={(faq) => set({ faq })} />
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-between gap-2">
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (!confirm("Khôi phục toàn bộ nội dung mẫu? Nội dung đang có sẽ bị thay thế.")) return;
            start(async () => {
              const r = await resetDriverPage();
              if (r.ok) {
                toast.success(r.message);
                router.refresh();
                window.location.reload();
              } else toast.error(r.error);
            });
          }}
        >
          <RotateCcw /> Khôi phục nội dung mẫu
        </Button>
        <Button disabled={busy} onClick={save}>
          {busy && <Loader2 className="animate-spin" />} Lưu thay đổi
        </Button>
      </div>
    </div>
  );
}
