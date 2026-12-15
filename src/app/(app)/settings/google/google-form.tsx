"use client";

import { useRef, useState, useTransition } from "react";
import { CheckCircle2, Loader2, PlugZap, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useFormSubmit } from "@/lib/use-form-submit";
import { saveGoogle, testGoogle, type ActionResult } from "./actions";

type Values = { measurementId: string; propertyId: string; searchConsoleSite: string; serviceAccountEmail: string };

export function GoogleForm({ values }: { values: Values }) {
  const [formKey, setFormKey] = useState(0);
  const [state, onSubmit, pending] = useFormSubmit<ActionResult>(saveGoogle, (res) => {
    if (res.ok) {
      toast.success(res.message);
      setFormKey((k) => k + 1);
    }
  });
  const jsonRef = useRef<HTMLTextAreaElement>(null);
  const [test, setTest] = useState<{ ok: boolean; ga: string; sc: string }>();
  const [testing, startTest] = useTransition();

  async function loadFile(file?: File) {
    if (!file || !jsonRef.current) return;
    jsonRef.current.value = await file.text();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kết nối Google</CardTitle>
        <CardDescription>
          Lưu xong, website tự gắn mã theo dõi; trang Thống kê website và lệnh /thongke trong nhóm Telegram đọc số liệu từ Google.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form key={formKey} className="grid gap-5" onSubmit={onSubmit}>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="measurementId">Mã đo lường GA4 (Measurement ID)</Label>
              <Input id="measurementId" name="measurementId" defaultValue={values.measurementId} placeholder="G-XXXXXXXXXX" />
              <p className="text-xs text-muted-foreground">Dùng để gắn mã theo dõi lên website. Để trống để gỡ mã.</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="propertyId">Property ID GA4</Label>
              <Input id="propertyId" name="propertyId" inputMode="numeric" defaultValue={values.propertyId} placeholder="412345678" />
              <p className="text-xs text-muted-foreground">Dãy số trong Quản trị → Chi tiết thuộc tính. Dùng để đọc số liệu.</p>
            </div>
            <div className="grid gap-1.5 md:col-span-2">
              <Label htmlFor="searchConsoleSite">Trang web trong Search Console</Label>
              <Input
                id="searchConsoleSite"
                name="searchConsoleSite"
                defaultValue={values.searchConsoleSite}
                placeholder="sc-domain:vinaduong.vn hoặc https://vinaduong.vn/"
              />
              <p className="text-xs text-muted-foreground">
                Thuộc tính loại Miền nhập <code>sc-domain:tênmiền</code>; loại Tiền tố URL nhập đúng địa chỉ, có dấu / ở cuối.
              </p>
            </div>
            <div className="grid gap-1.5 md:col-span-2">
              <Label htmlFor="serviceAccount">Khoá tài khoản dịch vụ (tệp JSON)</Label>
              {values.serviceAccountEmail ? (
                <p className="text-sm">
                  Đang dùng: <span className="font-medium">{values.serviceAccountEmail}</span>. Chỉ chọn tệp mới khi muốn thay khoá.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Chưa có khoá.</p>
              )}
              <Input type="file" accept=".json,application/json" onChange={(e) => loadFile(e.target.files?.[0])} />
              <Textarea
                ref={jsonRef}
                id="serviceAccount"
                name="serviceAccount"
                rows={3}
                className="max-h-40 font-mono text-xs"
                placeholder='Hoặc dán nội dung tệp JSON: { "type": "service_account", ... }'
                autoComplete="off"
                spellCheck={false}
              />
              {values.serviceAccountEmail && (
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" name="removeServiceAccount" /> Xoá khoá đang dùng
                </label>
              )}
              <p className="text-xs text-muted-foreground">Khoá được mã hoá trước khi lưu và không hiện lại trên trang này.</p>
            </div>
          </div>
          {state && !state.ok && <p className="text-sm font-medium text-destructive">{state.error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Lưu
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={testing}
              onClick={() => startTest(async () => setTest(await testGoogle()))}
            >
              {testing ? <Loader2 className="animate-spin" /> : <PlugZap />} Kiểm tra kết nối
            </Button>
          </div>
          {test && (
            <ul className="grid gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
              {[
                ["Google Analytics", test.ga],
                ["Search Console", test.sc],
              ].map(([name, msg]) => {
                const good = msg!.startsWith("Kết nối được");
                return (
                  <li key={name} className="flex gap-2">
                    {good ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                    )}
                    <span>
                      <span className="font-medium">{name}:</span> {msg}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
