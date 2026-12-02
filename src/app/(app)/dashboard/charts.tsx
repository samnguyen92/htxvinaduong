"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Biểu đồ cột theo ngày (một hoặc nhiều chuỗi xếp chồng), vẽ bằng HTML.
 * Quy ước: cột tối đa 24px, đầu cột bo 4px, khe 2px giữa các đoạn, lưới mảnh, có chú giải và tooltip khi rê chuột.
 */
export type Series = { key: string; label: string; color: string };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= v) return m * exp;
  return 10 * exp;
}

function shortDate(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

export function DailyBars({
  data,
  series,
  unit = "count",
  height = 200,
  emptyText = "Chưa có dữ liệu trong khoảng thời gian này",
}: {
  data: ({ date: string } & Record<string, number | string>)[];
  series: Series[];
  unit?: "count" | "usd";
  height?: number;
  emptyText?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const format = (v: number) =>
    unit === "usd" ? (v === 0 ? "$0" : `$${v < 1 ? v.toFixed(4) : v.toFixed(2)}`) : v.toLocaleString("vi-VN");
  const totals = data.map((d) => series.reduce((s, se) => s + Number(d[se.key] ?? 0), 0));
  let max = niceMax(Math.max(...totals, 0));
  // Đếm số lượng: vạch giữa phải là số nguyên.
  if (unit === "count" && max % 2) max = Math.max(2, max + 1);
  const ticks = [0, max / 2, max];
  const empty = totals.every((t) => t === 0);
  const labelEvery = Math.ceil(data.length / 6);

  return (
    <div>
      {series.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="relative flex gap-2">
        {/* Trục tung */}
        <div className="flex w-10 shrink-0 flex-col-reverse justify-between text-right text-[10px] text-muted-foreground tabular-nums" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {format(t)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          {/* Lưới */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col justify-between" style={{ height }}>
            {ticks.map((t) => (
              <div key={t} className="h-px bg-border" />
            ))}
          </div>
          {empty && (
            <p className="absolute inset-x-0 grid place-items-center text-xs text-muted-foreground" style={{ height }}>
              {emptyText}
            </p>
          )}
          <div className="relative flex" style={{ height }} onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => {
              const total = totals[i]!;
              const visible = series.filter((s) => Number(d[s.key] ?? 0) > 0);
              return (
                <div
                  key={d.date}
                  className="relative flex flex-1 cursor-default justify-center"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  tabIndex={-1}
                >
                  {hover === i && <div className="absolute inset-y-0 w-full bg-muted/60" />}
                  <div
                    className="relative flex w-[70%] max-w-6 flex-col-reverse gap-[2px] self-end"
                    style={{ height: `${(total / max) * 100}%` }}
                  >
                    {visible.map((s, j) => (
                      <div
                        key={s.key}
                        className={cn("min-h-[2px]", j === visible.length - 1 && "rounded-t")}
                        // Chuẩn hoá theo tổng: flex-grow cộng lại < 1 sẽ không lấp đầy cột.
                        style={{ background: s.color, flexGrow: Number(d[s.key]) / total, flexBasis: 0 }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {/* Nhãn trục hoành */}
          <div className="mt-1.5 flex text-[10px] text-muted-foreground">
            {data.map((d, i) => (
              <span key={d.date} className="flex-1 text-center whitespace-nowrap">
                {i % labelEvery === 0 || i === data.length - 1 ? shortDate(d.date) : ""}
              </span>
            ))}
          </div>
          {hover !== null && data[hover] && (
            <div
              className="pointer-events-none absolute top-0 z-10 min-w-36 rounded-md border bg-popover px-3 py-2 text-xs shadow-md"
              style={
                hover > data.length / 2
                  ? { right: `${((data.length - hover) / data.length) * 100}%`, marginRight: 8 }
                  : { left: `${((hover + 1) / data.length) * 100}%`, marginLeft: 8 }
              }
            >
              <p className="mb-1 font-medium">{shortDate(data[hover].date)}</p>
              {series.map((s) => (
                <p key={s.key} className="flex items-center gap-2">
                  <span className="size-2 rounded-sm" style={{ background: s.color }} />
                  <span className="text-muted-foreground">{s.label}</span>
                  <span className="ml-auto font-medium tabular-nums">{format(Number(data[hover]![s.key] ?? 0))}</span>
                </p>
              ))}
              {series.length > 1 && (
                <p className="mt-1 flex border-t pt-1 font-medium">
                  Tổng <span className="ml-auto tabular-nums">{format(totals[hover]!)}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Thanh ngang so sánh độ lớn (một màu), giá trị ghi ở đầu thanh. */
export function HBars({
  items,
  color,
}: {
  items: { label: string; value: number; hint?: string }[];
  color: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="grid gap-3">
      {items.map((it) => (
        <li key={it.label} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span>{it.label}</span>
            {it.hint && <span className="text-xs text-muted-foreground">{it.hint}</span>}
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2.5 flex-1">
              <div
                className="h-full rounded-r"
                style={{ width: `${(it.value / max) * 100}%`, background: color, minWidth: it.value ? 2 : 0 }}
              />
            </div>
            <span className="w-8 text-right text-sm font-medium tabular-nums">{it.value}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
