"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSiteInfo, type ActionResult } from "./actions";

type Info = {
  address: string;
  hotline: string;
  zaloUrl: string;
  facebookUrl: string;
  email: string;
  taxCode: string;
  workingHours: string;
};

const FIELDS: { name: keyof Info; label: string; hint?: string; placeholder?: string; type?: string; required?: boolean }[] = [
  { name: "hotline", label: "Hotline", required: true, placeholder: "0901195816", hint: "Hiện ở đầu trang, nút Gọi ngay và form liên hệ." },
  { name: "address", label: "Địa chỉ văn phòng", required: true, hint: "Bản đồ ở trang Liên hệ tìm theo địa chỉ này." },
  { name: "zaloUrl", label: "Link Zalo", placeholder: "https://zalo.me/...", hint: "Link Zalo OA hoặc zalo.me/số điện thoại. Để trống để ẩn nút Nhắn Zalo." },
  { name: "facebookUrl", label: "Link fanpage Facebook", placeholder: "https://facebook.com/..." },
  { name: "email", label: "Email", type: "email" },
  { name: "workingHours", label: "Giờ làm việc", placeholder: "Thứ 2 – Chủ nhật, 7:00 – 21:00" },
  { name: "taxCode", label: "Mã số thuế / số đăng ký HTX", hint: "Hiện ở chân trang và trang Giới thiệu." },
];

export function SiteInfoForm({ info }: { info: Info }) {
  const [state, setState] = useState<ActionResult>();
  const [pending, start] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Thông tin liên hệ</CardTitle>
        <CardDescription>Hiện ở đầu trang, chân trang, trang Liên hệ và Giới thiệu của website.</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Dùng onSubmit thay vì action={...} để React không xoá các ô đã nhập khi lưu bị báo lỗi. */}
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const res = await saveSiteInfo(undefined, fd);
              setState(res);
              if (res.ok) toast.success(res.message);
            });
          }}
        >
          <div className="grid gap-5 md:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.name} className={f.name === "address" || f.name === "zaloUrl" ? "grid gap-1.5 md:col-span-2" : "grid gap-1.5"}>
                <Label htmlFor={f.name}>
                  {f.label}
                  {f.required && <span className="text-destructive">*</span>}
                </Label>
                <Input id={f.name} name={f.name} type={f.type ?? "text"} defaultValue={info[f.name]} placeholder={f.placeholder} />
                {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
              </div>
            ))}
          </div>
          {state && !state.ok && <p className="text-sm font-medium text-destructive">{state.error}</p>}
          <div>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Lưu thông tin
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
