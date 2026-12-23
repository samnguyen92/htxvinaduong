"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatVnd } from "@/lib/members-shared";
import { saveRates } from "../actions";

type Item = { id: string; name: string; hidden: boolean; rate: number | null; sub?: string | null; price?: number | null };

const clean = (v: string) => v.replace(",", ".").replace(/[^0-9.]/g, "").slice(0, 6);

function RateList({
  items,
  values,
  onChange,
  defaultRate,
}: {
  items: Item[];
  values: Record<string, string>;
  onChange: (id: string, v: string) => void;
  defaultRate: string;
}) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Chưa có.</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {items.map((it) => (
        <li key={it.id} className="flex items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {it.name} {it.hidden && <span className="text-xs font-normal text-muted-foreground">(đang ẩn)</span>}
            </p>
            {(it.sub || it.price != null) && (
              <p className="text-xs text-muted-foreground">{[it.sub, it.price != null ? formatVnd(it.price) : null].filter(Boolean).join(" · ")}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Input
              aria-label={`% hoa hồng ${it.name}`}
              value={values[it.id] ?? ""}
              placeholder={`${defaultRate || "0"} (chung)`}
              inputMode="decimal"
              className="h-8 w-28 text-right"
              onChange={(e) => onChange(it.id, clean(e.target.value))}
            />
            <span className="text-sm text-muted-foreground">%</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function RatesForm({ defaultRate, services, products }: { defaultRate: number; services: Item[]; products: Item[] }) {
  const init = (items: Item[]) => Object.fromEntries(items.map((i) => [i.id, i.rate == null ? "" : String(i.rate)]));
  const [def, setDef] = useState(String(defaultRate));
  const [sv, setSv] = useState<Record<string, string>>(() => init(services));
  const [pv, setPv] = useState<Record<string, string>>(() => init(products));
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      const r = await saveRates({
        defaultRate: def,
        services: services.map((s) => ({ id: s.id, rate: sv[s.id] ?? "" })),
        products: products.map((p) => ({ id: p.id, rate: pv[p.id] ?? "" })),
      });
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
    });
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Mức chung</CardTitle>
          <CardDescription>Áp dụng cho dịch vụ, sản phẩm để trống ô %, và khách không gắn dịch vụ / sản phẩm cụ thể.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-end gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="rate-default">% mặc định</Label>
            <Input id="rate-default" value={def} inputMode="decimal" className="w-32 text-right" onChange={(e) => setDef(clean(e.target.value))} />
          </div>
          <span className="pb-2 text-sm text-muted-foreground">%</span>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Dịch vụ</CardTitle>
          <CardDescription>Thuê xe dài hạn: % tính trên tiền thuê tháng đầu.</CardDescription>
        </CardHeader>
        <CardContent>
          <RateList items={services} values={sv} defaultRate={def} onChange={(id, v) => setSv({ ...sv, [id]: v })} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Sản phẩm</CardTitle>
        </CardHeader>
        <CardContent>
          <RateList items={products} values={pv} defaultRate={def} onChange={(id, v) => setPv({ ...pv, [id]: v })} />
        </CardContent>
      </Card>
      <div>
        <Button onClick={save} disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Lưu % hoa hồng
        </Button>
      </div>
    </div>
  );
}
