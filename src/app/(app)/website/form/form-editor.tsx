"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { INTENT_LABELS } from "@/lib/labels";
import {
  DEFAULT_CONTACT_FORM,
  NEED_INTENTS,
  TEXT_DEFAULTS,
  TEXT_LABELS,
  type ContactFormSettings,
  type ExtraField,
  type NeedOption,
  type TextKey,
} from "@/lib/site/contact-form-shared";
import { saveContactForm } from "./actions";

const TEXT_GROUPS: { title: string; keys: TextKey[] }[] = [
  { title: "Trang Liên hệ", keys: ["contactTitle", "contactText"] },
  { title: "Trong trang dịch vụ", keys: ["serviceTitle", "serviceText"] },
  { title: "Trong trang sản phẩm", keys: ["productTitle", "productText"] },
  { title: "Dùng chung cho mọi form", keys: ["messageLabel", "messagePlaceholder", "submit", "sentTitle", "sentText"] },
];

/** Mã ngẫu nhiên cho lựa chọn / ô mới (chữ thường, số). */
function newId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

function lines(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

function RowTools({ onUp, onDown, onDelete }: { onUp: () => void; onDown: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-1">
      <Button type="button" variant="ghost" size="icon" aria-label="Lên trên" onClick={onUp}>
        <ArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label="Xuống dưới" onClick={onDown}>
        <ArrowDown />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label="Xoá" className="text-destructive" onClick={onDelete}>
        <Trash2 />
      </Button>
    </div>
  );
}

export function FormEditor({ initial }: { initial: ContactFormSettings }) {
  const [s, setS] = useState(initial);
  const [saving, start] = useTransition();
  const [dirty, setDirty] = useState(false);

  const update = (patch: Partial<ContactFormSettings>) => {
    setS((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const setText = (k: TextKey, lang: "vi" | "en", v: string) =>
    update({ texts: { ...s.texts, [k]: { ...s.texts[k], [lang]: v } } });
  const setNeed = (i: number, patch: Partial<NeedOption>) =>
    update({ needs: s.needs.map((n, j) => (j === i ? { ...n, ...patch } : n)) });
  const setField = (i: number, patch: Partial<ExtraField>) =>
    update({ fields: s.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });

  function save() {
    start(async () => {
      const r = await saveContactForm(s);
      if (r.ok) {
        toast.success(r.message ?? "Đã lưu");
        setDirty(false);
      } else toast.error(r.error);
    });
  }

  return (
    <div className="grid max-w-4xl gap-6 pb-24">
      <Card>
        <CardHeader>
          <CardTitle>Chữ trên form</CardTitle>
          <CardDescription>
            Để trống ô nào thì website dùng câu mặc định (chữ mờ trong ô). Ô tiếng Anh dùng cho bản tiếng Anh của website (/en).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          {TEXT_GROUPS.map((g) => (
            <div key={g.title} className="grid gap-3">
              <p className="text-sm font-semibold">{g.title}</p>
              {g.keys.map((k) => (
                <div key={k} className="grid gap-1.5">
                  <Label>{TEXT_LABELS[k].label}</Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      aria-label={`${TEXT_LABELS[k].label} (tiếng Việt)`}
                      value={s.texts[k].vi}
                      placeholder={TEXT_DEFAULTS[k].vi}
                      maxLength={300}
                      onChange={(e) => setText(k, "vi", e.target.value)}
                    />
                    <Input
                      aria-label={`${TEXT_LABELS[k].label} (tiếng Anh)`}
                      value={s.texts[k].en}
                      placeholder={`EN: ${TEXT_DEFAULTS[k].en}`}
                      maxLength={300}
                      onChange={(e) => setText(k, "en", e.target.value)}
                    />
                  </div>
                  {TEXT_LABELS[k].hint && <p className="text-xs text-muted-foreground">{TEXT_LABELS[k].hint}</p>}
                </div>
              ))}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ô “Bạn cần”</CardTitle>
          <CardDescription>
            Danh sách lựa chọn ở form trang Liên hệ. Mỗi lựa chọn gắn với một <b>nhóm khách</b> để lọc trong Khách tiềm năng và
            nhóm nhận báo; tên lựa chọn được ghi vào mục “Nhu cầu” của khách. Form trong trang dịch vụ / sản phẩm không có ô
            này (tự theo dịch vụ / sản phẩm khách đang xem).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {s.needs.map((n, i) => (
            <div key={n.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[auto_1fr_1fr_11rem_auto] sm:items-center">
              <Switch
                checked={n.enabled}
                aria-label="Hiện lựa chọn này"
                onCheckedChange={(v) => setNeed(i, { enabled: v })}
              />
              <Input
                aria-label="Tên lựa chọn (tiếng Việt)"
                value={n.label.vi}
                placeholder="Ví dụ: Ứng tuyển làm tài xế"
                maxLength={120}
                onChange={(e) => setNeed(i, { label: { ...n.label, vi: e.target.value } })}
              />
              <Input
                aria-label="Tên lựa chọn (tiếng Anh)"
                value={n.label.en}
                placeholder="EN (không bắt buộc)"
                maxLength={120}
                onChange={(e) => setNeed(i, { label: { ...n.label, en: e.target.value } })}
              />
              <NativeSelect
                aria-label="Nhóm khách"
                value={n.intent}
                onChange={(e) => setNeed(i, { intent: e.target.value as NeedOption["intent"] })}
              >
                {NEED_INTENTS.map((it) => (
                  <option key={it} value={it}>
                    {INTENT_LABELS[it]}
                  </option>
                ))}
              </NativeSelect>
              <RowTools
                onUp={() => update({ needs: move(s.needs, i, -1) })}
                onDown={() => update({ needs: move(s.needs, i, 1) })}
                onDelete={() => update({ needs: s.needs.filter((_, j) => j !== i) })}
              />
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={s.needs.length >= 12}
              onClick={() =>
                update({ needs: [...s.needs, { id: newId("n"), label: { vi: "", en: "" }, intent: "other", enabled: true }] })
              }
            >
              <Plus /> Thêm lựa chọn
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ô hỏi thêm</CardTitle>
          <CardDescription>
            Thêm ô cho khách điền, ví dụ “Khu vực”, “Loại xe”, “Năm kinh nghiệm lái xe”. Câu trả lời hiện trong phiếu khách
            tiềm năng, tin báo vào nhóm và tệp Excel.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {s.fields.length === 0 && <p className="text-sm text-muted-foreground">Chưa có ô hỏi thêm.</p>}
          {s.fields.map((f, i) => (
            <div key={f.id} className="grid gap-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={f.enabled} onCheckedChange={(v) => setField(i, { enabled: v })} /> Hiện
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={f.required} onCheckedChange={(v) => setField(i, { required: v })} /> Bắt buộc
                </label>
                <div className="ml-auto">
                  <RowTools
                    onUp={() => update({ fields: move(s.fields, i, -1) })}
                    onDown={() => update({ fields: move(s.fields, i, 1) })}
                    onDelete={() => update({ fields: s.fields.filter((_, j) => j !== i) })}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>Tên ô</Label>
                  <Input
                    value={f.label.vi}
                    placeholder="Ví dụ: Khu vực"
                    maxLength={80}
                    onChange={(e) => setField(i, { label: { ...f.label, vi: e.target.value } })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Tên ô (tiếng Anh)</Label>
                  <Input
                    value={f.label.en}
                    placeholder="EN (không bắt buộc)"
                    maxLength={80}
                    onChange={(e) => setField(i, { label: { ...f.label, en: e.target.value } })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Kiểu</Label>
                  <NativeSelect value={f.kind} onChange={(e) => setField(i, { kind: e.target.value as ExtraField["kind"] })}>
                    <option value="text">Khách tự gõ</option>
                    <option value="select">Chọn trong danh sách</option>
                  </NativeSelect>
                </div>
                <div className="grid gap-1.5">
                  <Label>Hiện ở</Label>
                  <NativeSelect value={f.scope} onChange={(e) => setField(i, { scope: e.target.value as ExtraField["scope"] })}>
                    <option value="all">Mọi form (Liên hệ, dịch vụ, sản phẩm)</option>
                    <option value="contact">Chỉ form trang Liên hệ</option>
                  </NativeSelect>
                </div>
                <div className="grid gap-1.5">
                  <Label>Chữ gợi ý</Label>
                  <Input
                    value={f.placeholder.vi}
                    placeholder={f.kind === "select" ? "Mặc định: Chọn…" : "Ví dụ: Quận 1"}
                    maxLength={120}
                    onChange={(e) => setField(i, { placeholder: { ...f.placeholder, vi: e.target.value } })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Chữ gợi ý (tiếng Anh)</Label>
                  <Input
                    value={f.placeholder.en}
                    placeholder="EN (không bắt buộc)"
                    maxLength={120}
                    onChange={(e) => setField(i, { placeholder: { ...f.placeholder, en: e.target.value } })}
                  />
                </div>
                {f.kind === "select" && (
                  <>
                    <div className="grid gap-1.5">
                      <Label>Các lựa chọn (mỗi dòng một lựa chọn)</Label>
                      <Textarea
                        rows={4}
                        value={f.options.join("\n")}
                        placeholder={"Quận 1\nQuận 3\nThủ Đức"}
                        onChange={(e) => setField(i, { options: e.target.value.split("\n").map((l) => l.slice(0, 80)) })}
                        onBlur={() => setField(i, { options: lines(f.options.join("\n")) })}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Các lựa chọn (tiếng Anh, cùng thứ tự)</Label>
                      <Textarea
                        rows={4}
                        value={f.optionsEn.join("\n")}
                        placeholder="Để trống thì dùng tiếng Việt"
                        onChange={(e) => setField(i, { optionsEn: e.target.value.split("\n").map((l) => l.slice(0, 80)) })}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={s.fields.length >= 8}
              onClick={() =>
                update({
                  fields: [
                    ...s.fields,
                    {
                      id: newId("f"),
                      label: { vi: "", en: "" },
                      kind: "text",
                      options: [],
                      optionsEn: [],
                      placeholder: { vi: "", en: "" },
                      required: false,
                      scope: "all",
                      enabled: true,
                    },
                  ],
                })
              }
            >
              <Plus /> Thêm ô hỏi thêm
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur lg:left-64">
        <div className="flex max-w-4xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Lưu form
          </Button>
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => {
              if (confirm("Đưa form về như mặc định ban đầu? Bấm Lưu để áp dụng.")) {
                setS(DEFAULT_CONTACT_FORM);
                setDirty(true);
              }
            }}
          >
            <RotateCcw /> Về mặc định
          </Button>
          <Button variant="ghost" nativeButton={false} render={<a href="/lien-he" target="_blank" rel="noreferrer" />}>
            <ExternalLink /> Xem form trên website
          </Button>
          {dirty && <span className="text-sm text-amber-700">Có thay đổi chưa lưu</span>}
        </div>
      </div>
    </div>
  );
}
