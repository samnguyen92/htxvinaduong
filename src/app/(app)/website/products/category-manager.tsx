"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deleteCategory, moveCategory, saveCategory, type CategoryInput } from "./actions";

type Category = { id: string; name: string; slug: string; description: string | null; count: number };

/** Thêm, đổi tên, sắp xếp và xoá danh mục sản phẩm (cũng là menu con "Sản phẩm" trên website). */
export function CategoryManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | "new" | null>(null);

  function run(fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>, done?: () => void) {
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      if (res.message) toast.success(res.message);
      done?.();
      router.refresh();
    });
  }

  return (
    <div className="rounded-xl border bg-background">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Danh mục</h2>
        {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      </div>
      <ul className="divide-y">
        {categories.map((c, i) =>
          editing === c.id ? (
            <li key={c.id} className="p-3">
              <CategoryForm
                initial={{ id: c.id, name: c.name, slug: c.slug, description: c.description ?? "" }}
                pending={pending}
                onCancel={() => setEditing(null)}
                onSave={(v) => run(() => saveCategory(v), () => setEditing(null))}
              />
            </li>
          ) : (
            <li key={c.id} className="flex items-center gap-1 py-1.5 pr-2 pl-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.count} sản phẩm</p>
              </div>
              <Button variant="ghost" size="icon-xs" aria-label={`Đưa ${c.name} lên`} disabled={pending || i === 0} onClick={() => run(() => moveCategory(c.id, "up"))}>
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon-xs" aria-label={`Đưa ${c.name} xuống`} disabled={pending || i === categories.length - 1} onClick={() => run(() => moveCategory(c.id, "down"))}>
                <ArrowDown />
              </Button>
              <Button variant="ghost" size="icon-xs" aria-label={`Sửa ${c.name}`} disabled={pending} onClick={() => setEditing(c.id)}>
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Xoá ${c.name}`}
                disabled={pending}
                className="text-destructive hover:text-destructive"
                onClick={() => {
                  const note = c.count ? ` ${c.count} sản phẩm trong danh mục sẽ chuyển sang "Chưa phân loại".` : "";
                  if (confirm(`Xoá danh mục "${c.name}"?${note}`)) run(() => deleteCategory(c.id));
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ),
        )}
      </ul>
      <div className="border-t p-3">
        {editing === "new" ? (
          <CategoryForm
            initial={{ name: "", slug: "", description: "" }}
            pending={pending}
            onCancel={() => setEditing(null)}
            onSave={(v) => run(() => saveCategory(v), () => setEditing(null))}
          />
        ) : (
          <Button variant="outline" size="sm" className="w-full" onClick={() => setEditing("new")}>
            <Plus /> Thêm danh mục
          </Button>
        )}
      </div>
    </div>
  );
}

function CategoryForm({
  initial,
  pending,
  onSave,
  onCancel,
}: {
  initial: CategoryInput;
  pending: boolean;
  onSave: (v: CategoryInput) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(v);
      }}
    >
      <Input autoFocus value={v.name} maxLength={80} placeholder="Tên danh mục" aria-label="Tên danh mục" onChange={(e) => setV({ ...v, name: e.target.value })} />
      <Textarea
        value={v.description}
        maxLength={300}
        rows={2}
        placeholder="Mô tả ngắn (không bắt buộc)"
        aria-label="Mô tả danh mục"
        onChange={(e) => setV({ ...v, description: e.target.value })}
      />
      {initial.id && (
        <div className="flex items-center rounded-lg border text-xs">
          <span className="pl-2 text-muted-foreground">?danh-muc=</span>
          <input value={v.slug} aria-label="Đường dẫn danh mục" onChange={(e) => setV({ ...v, slug: e.target.value })} className="h-7 min-w-0 flex-1 bg-transparent pr-2 outline-none" />
        </div>
      )}
      <div className="flex justify-end gap-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          <X /> Huỷ
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          <Check /> Lưu
        </Button>
      </div>
    </form>
  );
}
