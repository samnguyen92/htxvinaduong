"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QaFormDialog } from "@/components/qa-form-dialog";
import { createQa } from "../train/qa/actions";

type Item = { message_id: string; conversation_id: string; question: string; answer: string };

/** Các câu khách hỏi mà bot không tìm thấy tài liệu: nhân viên nhập câu trả lời chuẩn để dạy bot. */
export function TeachList({ items }: { items: Item[] }) {
  const router = useRouter();
  const [teaching, setTeaching] = useState<Item | null>(null);

  if (!items.length) {
    return <p className="text-sm text-muted-foreground">Bot đã có dữ liệu cho mọi câu hỏi trong khoảng thời gian này.</p>;
  }
  return (
    <>
      <ul className="divide-y">
        {items.map((it) => (
          <li key={it.message_id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm">“{it.question}”</p>
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">Bot: {it.answer}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Xem hội thoại"
              nativeButton={false}
              render={<Link href={`/inbox?c=${it.conversation_id}`} />}
            >
              <MessagesSquare />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setTeaching(it)}>
              <GraduationCap /> Dạy bot
            </Button>
          </li>
        ))}
      </ul>
      <QaFormDialog
        title="Dạy bot trả lời câu này"
        description="Nhập câu trả lời chuẩn. Lần sau khách hỏi tương tự, bot sẽ trả lời theo nội dung này."
        submitLabel="Lưu & dạy bot"
        open={!!teaching}
        onOpenChange={(o) => !o && setTeaching(null)}
        initial={teaching ? { question: teaching.question, answer: "" } : undefined}
        onSubmit={async (v) => {
          const r = await createQa({ ...v, source: "correction", sourceMessageId: teaching!.message_id });
          if (r.ok) router.refresh();
          return r;
        }}
      />
    </>
  );
}
