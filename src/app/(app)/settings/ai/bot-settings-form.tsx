"use client";

import { useState } from "react";
import { Bot, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveBotSettings, type ActionResult } from "./actions";
import { useFormSubmit } from "@/lib/use-form-submit";
import { ModelPicker, type PickerModel } from "./model-picker";

type BotData = {
  id: string;
  name: string;
  model: string;
  visionModel: string | null;
  temperature: number;
  systemPrompt: string;
  welcomeMessage: string | null;
  handoffMessage: string | null;
  welcomeMessageEn: string | null;
  handoffMessageEn: string | null;
};

function tempLabel(t: number) {
  if (t <= 0.3) return "Chính xác, ổn định";
  if (t <= 0.7) return "Cân bằng";
  return "Sáng tạo, đa dạng";
}

export function BotSettingsForm({
  bot,
  models,
  modelsError,
}: {
  bot: BotData;
  models: PickerModel[];
  modelsError?: string;
}) {
  const [temp, setTemp] = useState(bot.temperature);
  const [state, onSubmit, pending] = useFormSubmit<ActionResult>(saveBotSettings, (res) => {
    if (res.ok) toast.success(res.message);
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="size-4 text-primary" /> {bot.name}
        </CardTitle>
        <CardDescription>Model AI và cách bot trò chuyện với khách hàng</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-6">
          <input type="hidden" name="botId" value={bot.id} />
          {modelsError && <p className="text-sm text-destructive">{modelsError}</p>}

          <div className="grid gap-6 md:grid-cols-2">
            <div className="grid content-start gap-1.5">
              <Label>Model trả lời khách</Label>
              <ModelPicker name="model" models={models} defaultValue={bot.model} />
              <p className="text-xs text-muted-foreground">Dùng cho mọi câu trả lời. Nên chọn model rẻ, nhanh.</p>
            </div>
            <div className="grid content-start gap-1.5">
              <Label>Model đọc ảnh</Label>
              <ModelPicker
                name="visionModel"
                models={models}
                defaultValue={bot.visionModel}
                visionOnly
                placeholder="Chọn model hỗ trợ ảnh"
              />
              <p className="text-xs text-muted-foreground">Dùng để học từ ảnh chụp đoạn chat mẫu.</p>
            </div>
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="temperature">Độ sáng tạo</Label>
              <span className="text-sm text-muted-foreground tabular-nums">
                {temp.toFixed(1)} · {tempLabel(temp)}
              </span>
            </div>
            <input
              id="temperature"
              name="temperature"
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={temp}
              onChange={(e) => setTemp(Number(e.target.value))}
              className="w-full accent-primary"
            />
            <p className="text-xs text-muted-foreground">
              Chăm sóc khách hàng nên để thấp (0.2–0.4) để bot trả lời nhất quán, không tự bịa thông tin.
            </p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="systemPrompt">Hướng dẫn cho bot (system prompt)</Label>
            <Textarea
              id="systemPrompt"
              name="systemPrompt"
              defaultValue={bot.systemPrompt}
              rows={14}
              className="font-mono text-[13px] leading-relaxed"
            />
            <p className="text-xs text-muted-foreground">
              Mô tả vai trò, giọng điệu và quy tắc của bot. Thông tin cụ thể (giá, thủ tục) nên đưa vào Tài liệu hoặc
              Cặp hỏi – đáp để dễ cập nhật.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="grid content-start gap-1.5">
              <Label htmlFor="welcomeMessage">Tin nhắn chào</Label>
              <Textarea id="welcomeMessage" name="welcomeMessage" defaultValue={bot.welcomeMessage ?? ""} rows={4} />
              <p className="text-xs text-muted-foreground">Gửi khi khách bắt đầu trò chuyện.</p>
            </div>
            <div className="grid content-start gap-1.5">
              <Label htmlFor="handoffMessage">Tin nhắn chuyển nhân viên</Label>
              <Textarea id="handoffMessage" name="handoffMessage" defaultValue={bot.handoffMessage ?? ""} rows={4} />
              <p className="text-xs text-muted-foreground">Gửi khi bot chuyển hội thoại cho người thật.</p>
            </div>
          </div>

          <div className="grid gap-3 rounded-lg border bg-muted/30 p-4">
            <div>
              <p className="text-sm font-medium">Khách nhắn tiếng Anh</p>
              <p className="text-xs text-muted-foreground">
                Bot mặc định trả lời tiếng Việt và tự chuyển sang tiếng Anh khi khách viết tiếng Anh (hoặc mở chat từ
                website tiếng Anh). Hai tin dưới đây dùng cho khách đó; để trống thì bot dùng câu tiếng Anh có sẵn.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="grid content-start gap-1.5">
                <Label htmlFor="welcomeMessageEn">Tin nhắn chào (tiếng Anh)</Label>
                <Textarea
                  id="welcomeMessageEn"
                  name="welcomeMessageEn"
                  lang="en"
                  defaultValue={bot.welcomeMessageEn ?? ""}
                  placeholder="Hello! Welcome to Vinaduong Transport Cooperative. How can I help you today?"
                  rows={3}
                />
              </div>
              <div className="grid content-start gap-1.5">
                <Label htmlFor="handoffMessageEn">Tin nhắn chuyển nhân viên (tiếng Anh)</Label>
                <Textarea
                  id="handoffMessageEn"
                  name="handoffMessageEn"
                  lang="en"
                  defaultValue={bot.handoffMessageEn ?? ""}
                  placeholder="Thank you! I've passed your request to our staff. Someone will get back to you shortly."
                  rows={3}
                />
              </div>
            </div>
          </div>

          {state && !state.ok && <p className="text-sm text-destructive">{state.error}</p>}
          <div>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Lưu cấu hình
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
