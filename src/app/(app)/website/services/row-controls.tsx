"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { moveService, setServicePublished } from "./actions";

/** Ẩn / hiện và đổi thứ tự một dịch vụ ngay trong danh sách. */
export function ServiceRowControls({ id, published, first, last }: { id: string; published: boolean; first: boolean; last: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function run(fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) {
    start(async () => {
      const res = await fn();
      if (!res.ok) toast.error(res.error);
      else if (res.message) toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-1">
      <Switch
        checked={published}
        disabled={pending}
        aria-label={published ? "Ẩn khỏi website" : "Hiện trên website"}
        onCheckedChange={(v) => run(() => setServicePublished(id, v))}
        className="mr-2"
      />
      <Button variant="ghost" size="icon-sm" aria-label="Đưa lên" disabled={pending || first} onClick={() => run(() => moveService(id, "up"))}>
        <ArrowUp />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="Đưa xuống" disabled={pending || last} onClick={() => run(() => moveService(id, "down"))}>
        <ArrowDown />
      </Button>
    </div>
  );
}
