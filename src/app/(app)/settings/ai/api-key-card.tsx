"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, ExternalLink, KeyRound, Loader2, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkKey, saveApiKey, type ActionResult } from "./actions";

export function ApiKeyCard({
  configured,
  maskedKey,
  embeddingModel,
}: {
  configured: boolean;
  maskedKey: string | null;
  embeddingModel: string;
}) {
  const [editing, setEditing] = useState(!configured);
  const [checking, startCheck] = useTransition();
  const [state, action, pending] = useActionState<ActionResult | undefined, FormData>(async (prev, fd) => {
    const res = await saveApiKey(prev, fd);
    if (res.ok) {
      toast.success(res.message);
      setEditing(false);
    }
    return res;
  }, undefined);

  function onCheck() {
    startCheck(async () => {
      const res = await checkKey();
      if (res.ok) {
        toast.success(
          `Key hoạt động tốt. Đã dùng $${res.usage.toFixed(4)}` +
            (res.limitRemaining != null ? `, còn $${res.limitRemaining.toFixed(2)}` : ""),
        );
      } else toast.error(res.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-4 text-primary" /> Kết nối OpenRouter
            </CardTitle>
            <CardDescription className="mt-1">
              OpenRouter là cổng trung gian để bot dùng các model AI (Claude, GPT, Gemini…) bằng một key duy nhất.
            </CardDescription>
          </div>
          {configured ? (
            <Badge className="shrink-0 gap-1 bg-emerald-600/10 text-emerald-700">
              <CheckCircle2 className="size-3" /> Đã kết nối
            </Badge>
          ) : (
            <Badge variant="secondary" className="shrink-0 gap-1">
              <XCircle className="size-3" /> Chưa kết nối
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-5">
        {configured && !editing ? (
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-md bg-muted px-2.5 py-1.5 font-mono text-sm">{maskedKey}</code>
            <Button variant="outline" size="sm" onClick={onCheck} disabled={checking}>
              {checking ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              Kiểm tra
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              Đổi key
            </Button>
          </div>
        ) : (
          <form action={action} className="grid gap-2">
            <Label htmlFor="apiKey">API key</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="apiKey"
                name="apiKey"
                type="password"
                placeholder="sk-or-v1-…"
                autoComplete="off"
                className="h-9 font-mono"
                required
              />
              <Button type="submit" className="h-9" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />}
                Lưu & kiểm tra
              </Button>
              {configured && (
                <Button type="button" variant="ghost" className="h-9" onClick={() => setEditing(false)}>
                  Huỷ
                </Button>
              )}
            </div>
            {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
            <p className="text-xs text-muted-foreground">Key được mã hoá trước khi lưu vào cơ sở dữ liệu.</p>
          </form>
        )}

        <details className="group rounded-lg border bg-muted/30 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium marker:text-muted-foreground">
            Hướng dẫn lấy API key OpenRouter
          </summary>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
            <li>
              Truy cập{" "}
              <a href="https://openrouter.ai" target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">
                openrouter.ai <ExternalLink className="inline size-3" />
              </a>{" "}
              và đăng nhập (dùng tài khoản Google cho nhanh).
            </li>
            <li>
              Vào <b>Settings → Credits</b>, nạp tiền (tối thiểu $5, thanh toán bằng thẻ Visa/Master). Với khoảng 100 tin
              nhắn/ngày, chi phí thường chỉ vài USD mỗi tháng.
            </li>
            <li>
              Vào <b>Settings → API Keys</b>, bấm <b>Create Key</b>, đặt tên (ví dụ &quot;Vinaduong CSKH&quot;). Nên đặt
              hạn mức chi tiêu (Credit limit) để kiểm soát chi phí.
            </li>
            <li>
              Sao chép key (bắt đầu bằng <code className="font-mono">sk-or-v1-</code>) và dán vào ô phía trên. Key chỉ
              hiển thị một lần, hãy lưu lại ở nơi an toàn.
            </li>
          </ol>
        </details>

        <p className="text-xs text-muted-foreground">
          Model tạo chỉ mục tìm kiếm (embedding): <code className="font-mono">{embeddingModel}</code>
        </p>
      </CardContent>
    </Card>
  );
}
