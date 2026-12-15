"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { setProductPublished } from "./actions";

export function ProductPublishedSwitch({ id, published }: { id: string; published: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={published}
      disabled={pending}
      aria-label={published ? "Ẩn khỏi website" : "Hiện trên website"}
      title={published ? "Đang hiển thị trên website" : "Đang ẩn"}
      onCheckedChange={(v) =>
        start(async () => {
          const res = await setProductPublished(id, v);
          if (!res.ok) toast.error(res.error);
          else toast.success(res.message);
          router.refresh();
        })
      }
    />
  );
}
