"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ArrowLeft, ExternalLink, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { INTENT_LABELS } from "@/lib/labels";
import { SERVICE_ICONS, SERVICE_INTENTS, type ServiceContent, type ServiceIcon, type ServiceIntent } from "@/lib/site/catalog-shared";
import { slugify } from "@/lib/site/slug";
import { deleteService, saveService } from "./actions";

export type EditorService = {
  id?: string;
  slug: string;
  slugEn: string;
  intent: ServiceIntent;
  icon: ServiceIcon;
  published: boolean;
  vi: ServiceContent;
  en: ServiceContent;
  hasEn: boolean;
};

type Lang = "vi" | "en";

export function ServiceEditor({ service }: { service: EditorService }) {
  const router = useRouter();
  const [form, setForm] = useState(service);
  const [lang, setLang] = useState<Lang>("vi");
  const [slugTouched, setSlugTouched] = useState({ vi: Boolean(service.id), en: Boolean(service.slugEn) });
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function set<K extends keyof EditorService>(key: K, value: EditorService[K]) {
    setDirty(true);
    setForm((f) => ({ ...f, [key]: value }));
  }

  function setContent<K extends keyof ServiceContent>(key: K, value: ServiceContent[K]) {
    setDirty(true);
    setForm((f) => {
      const next = { ...f, [lang]: { ...f[lang], [key]: value } };
      if (key === "title") {
        if (lang === "vi" && !slugTouched.vi) next.slug = slugify(String(value));
        if (lang === "en" && !slugTouched.en) next.slugEn = slugify(String(value));
      }
      return next;
    });
  }

  function save() {
    start(async () => {
      const res = await saveService(form);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setDirty(false);
      setForm((f) => ({ ...f, id: res.id }));
      setSlugTouched({ vi: true, en: true });
      if (!form.id) router.replace(`/website/services/${res.id}`);
      else router.refresh();
    });
  }

  function remove() {
    if (!form.id || !confirm("Xoá hẳn dịch vụ này khỏi website? Nếu chỉ muốn tạm ẩn, hãy tắt \"Hiển thị trên website\".")) return;
    start(async () => {
      const res = await deleteService(form.id!);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      setDirty(false);
      router.replace("/website/services");
    });
  }

  const c = form[lang];
  const showFields = lang === "vi" || form.hasEn;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/website/services" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Tất cả dịch vụ
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant={form.published ? "default" : "secondary"}>{form.published ? "Đang hiển thị" : "Đang ẩn"}</Badge>
          {dirty && <span className="text-xs text-muted-foreground">Có thay đổi chưa lưu</span>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex rounded-lg bg-muted p-0.5 text-sm" role="tablist" aria-label="Ngôn ngữ">
              {(["vi", "en"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={lang === l}
                  onClick={() => setLang(l)}
                  className={cn("rounded-md px-3 py-1 font-medium", lang === l ? "bg-background shadow-sm" : "text-muted-foreground")}
                >
                  {l === "vi" ? "Tiếng Việt" : "English"}
                  {l === "en" && !form.hasEn && " (chưa có)"}
                </button>
              ))}
            </div>
            {lang === "en" && (
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.hasEn} onCheckedChange={(v) => set("hasEn", v)} />
                Hiện dịch vụ ở website tiếng Anh
              </label>
            )}
          </div>

          {!showFields ? (
            <div className="rounded-xl border border-dashed bg-background px-6 py-12 text-center text-sm text-muted-foreground">
              Dịch vụ này chưa có bản tiếng Anh nên không hiện ở website /en. Bật công tắc phía trên để viết bản tiếng Anh.
            </div>
          ) : (
            <div className="space-y-5 rounded-xl border bg-background p-4 sm:p-5">
              <Field label="Tên dịch vụ" htmlFor="title">
                <Input id="title" value={c.title} maxLength={120} onChange={(e) => setContent("title", e.target.value)} placeholder={lang === "vi" ? "Ví dụ: Làm phù hiệu" : "e.g. Transport badge"} />
              </Field>
              <Field label="Dành cho" htmlFor="audience" hint="Dòng chữ nhỏ phía trên tên dịch vụ.">
                <Input id="audience" value={c.audience} maxLength={80} onChange={(e) => setContent("audience", e.target.value)} placeholder={lang === "vi" ? "Dành cho chủ xe" : "For car owners"} />
              </Field>
              <Field label="Mô tả ngắn" htmlFor="summary" hint="Hiện trên thẻ dịch vụ và khi chia sẻ link (1–2 câu).">
                <Textarea id="summary" value={c.summary} maxLength={400} rows={2} onChange={(e) => setContent("summary", e.target.value)} />
              </Field>
              <Field label="Giới thiệu" htmlFor="intro" hint="Đoạn mở đầu ở trang chi tiết.">
                <Textarea id="intro" value={c.intro} maxLength={2000} rows={4} onChange={(e) => setContent("intro", e.target.value)} />
              </Field>
              <div className="grid gap-5 md:grid-cols-2">
                <LinesField key={`b-${lang}`} label={lang === "vi" ? "Quyền lợi" : "What you get"} value={c.benefits} onChange={(v) => setContent("benefits", v)} />
                <LinesField key={`r-${lang}`} label={lang === "vi" ? "Cần chuẩn bị" : "What you need"} value={c.requirements} onChange={(v) => setContent("requirements", v)} />
              </div>

              <div className="space-y-2">
                <Label>Quy trình</Label>
                {c.steps.map((st, i) => (
                  <div key={i} className="flex gap-2 rounded-lg border p-2">
                    <span className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <Input value={st.title} maxLength={120} placeholder="Tên bước" aria-label={`Tên bước ${i + 1}`}
                        onChange={(e) => setContent("steps", c.steps.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} />
                      <Textarea value={st.text} maxLength={500} rows={2} placeholder="Mô tả bước" aria-label={`Mô tả bước ${i + 1}`}
                        onChange={(e) => setContent("steps", c.steps.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} />
                    </div>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Bỏ bước ${i + 1}`} onClick={() => setContent("steps", c.steps.filter((_, k) => k !== i))}>
                      <X />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={c.steps.length >= 12} onClick={() => setContent("steps", [...c.steps, { title: "", text: "" }])}>
                  <Plus /> Thêm bước
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Câu hỏi thường gặp</Label>
                {c.faqs.map((f, i) => (
                  <div key={i} className="flex gap-2 rounded-lg border p-2">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Input value={f.q} maxLength={300} placeholder="Câu hỏi" aria-label={`Câu hỏi ${i + 1}`}
                        onChange={(e) => setContent("faqs", c.faqs.map((x, k) => (k === i ? { ...x, q: e.target.value } : x)))} />
                      <Textarea value={f.a} maxLength={2000} rows={2} placeholder="Câu trả lời" aria-label={`Câu trả lời ${i + 1}`}
                        onChange={(e) => setContent("faqs", c.faqs.map((x, k) => (k === i ? { ...x, a: e.target.value } : x)))} />
                    </div>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Bỏ câu hỏi ${i + 1}`} onClick={() => setContent("faqs", c.faqs.filter((_, k) => k !== i))}>
                      <X />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={c.faqs.length >= 20} onClick={() => setContent("faqs", [...c.faqs, { q: "", a: "" }])}>
                  <Plus /> Thêm câu hỏi
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-xl border bg-background p-4">
            <Button className="w-full" disabled={pending} onClick={save}>
              {pending && <Loader2 className="animate-spin" />} {form.id ? "Lưu thay đổi" : "Tạo dịch vụ"}
            </Button>
            <label className="flex items-center justify-between gap-3 text-sm">
              Hiển thị trên website
              <Switch checked={form.published} onCheckedChange={(v) => set("published", v)} />
            </label>
            {form.id && service.published && (
              <Button variant="outline" className="w-full" nativeButton={false}
                render={<a href={`/dich-vu/${service.slug}`} target="_blank" rel="noopener noreferrer" />}>
                <ExternalLink /> Xem trên website
              </Button>
            )}
          </div>

          <div className="space-y-4 rounded-xl border bg-background p-4">
            <Field label="Nhóm khách khi đăng ký" htmlFor="intent" hint="Khách tiềm năng tạo từ form của dịch vụ này được xếp vào nhóm này.">
              <NativeSelect id="intent" value={form.intent} onChange={(e) => set("intent", e.target.value as ServiceIntent)}>
                {SERVICE_INTENTS.map((i) => (
                  <option key={i} value={i}>{INTENT_LABELS[i]}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Biểu tượng" htmlFor="icon">
              <NativeSelect id="icon" value={form.icon} onChange={(e) => set("icon", e.target.value as ServiceIcon)}>
                {(Object.keys(SERVICE_ICONS) as ServiceIcon[]).map((k) => (
                  <option key={k} value={k}>{SERVICE_ICONS[k]}</option>
                ))}
              </NativeSelect>
            </Field>
            <SlugField id="slug" prefix="/dich-vu/" value={form.slug}
              onChange={(v) => { setSlugTouched((t) => ({ ...t, vi: true })); set("slug", v); }}
              onBlur={() => setForm((f) => ({ ...f, slug: slugify(f.slug || f.vi.title) }))} label="Đường dẫn" />
            {form.hasEn && (
              <SlugField id="slugEn" prefix="/en/services/" value={form.slugEn}
                onChange={(v) => { setSlugTouched((t) => ({ ...t, en: true })); set("slugEn", v); }}
                onBlur={() => setForm((f) => ({ ...f, slugEn: slugify(f.slugEn || f.en.title) }))} label="Đường dẫn tiếng Anh" />
            )}
            {form.id && <p className="text-xs text-muted-foreground">Đổi đường dẫn sẽ làm link cũ đã chia sẻ không mở được.</p>}
          </div>

          {form.id && (
            <Button variant="ghost" className="w-full text-destructive hover:text-destructive" disabled={pending} onClick={remove}>
              <Trash2 /> Xoá dịch vụ
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Danh sách đơn giản: mỗi dòng một ý. */
function LinesField({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  // Giữ nguyên chữ đang gõ (kể cả dòng trống); cha đặt `key` theo ngôn ngữ để nạp lại khi đổi tab.
  const [text, setText] = useState(value.join("\n"));
  return (
    <Field label={label} hint="Mỗi dòng một ý.">
      <Textarea
        value={text}
        rows={5}
        aria-label={label}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.split("\n").map((l) => l.trim()).filter(Boolean));
        }}
      />
    </Field>
  );
}

function SlugField({ id, label, prefix, value, onChange, onBlur }: { id: string; label: string; prefix: string; value: string; onChange: (v: string) => void; onBlur: () => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center rounded-lg border text-sm focus-within:ring-3 focus-within:ring-ring/50">
        <span className="pl-2.5 text-muted-foreground">{prefix}</span>
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} className="h-8 min-w-0 flex-1 bg-transparent pr-2.5 outline-none" />
      </div>
    </div>
  );
}
