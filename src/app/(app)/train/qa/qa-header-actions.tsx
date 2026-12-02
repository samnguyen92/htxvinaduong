"use client";

import { ImageUp, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QaFormDialog } from "@/components/qa-form-dialog";
import { createQa } from "./actions";
import { ImageImportDialog } from "./image-import-dialog";

export function QaHeaderActions() {
  return (
    <>
      <ImageImportDialog
        trigger={
          <Button variant="outline">
            <ImageUp /> Học từ ảnh chụp
          </Button>
        }
      />
      <QaFormDialog
        title="Thêm cặp hỏi – đáp"
        description="Bot sẽ dùng câu trả lời này khi khách hỏi câu có cùng ý."
        submitLabel="Thêm"
        onSubmit={(v) => createQa(v)}
        trigger={
          <Button>
            <Plus /> Thêm cặp
          </Button>
        }
      />
    </>
  );
}
