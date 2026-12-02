"use client";

import { useActionState, useState } from "react";
import { FileUp, Link2, Loader2, Type } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { addFiles, addText, addUrl, type ActionResult } from "./actions";

function useFormAction(fn: (prev: ActionResult | undefined, fd: FormData) => Promise<ActionResult>) {
  // Đổi `key` của form sau khi lưu thành công để xoá nội dung đã nhập.
  const [version, setVersion] = useState(0);
  const [state, action, pending] = useActionState<ActionResult | undefined, FormData>(async (prev, fd) => {
    const res = await fn(prev, fd);
    if (res.ok) {
      toast.success(res.message);
      setVersion((v) => v + 1);
    }
    return res;
  }, undefined);
  return { version, state, action, pending };
}

function ErrorText({ state }: { state: ActionResult | undefined }) {
  return state && !state.ok ? <p className="text-sm text-destructive">{state.error}</p> : null;
}

export function AddKnowledge() {
  const file = useFormAction(addFiles);
  const url = useFormAction(addUrl);
  const text = useFormAction(addText);
  const [fileNames, setFileNames] = useState<string[]>([]);

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle>Thêm tài liệu</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="file">
          <TabsList className="w-full">
            <TabsTrigger value="file">
              <FileUp /> File
            </TabsTrigger>
            <TabsTrigger value="url">
              <Link2 /> Link web
            </TabsTrigger>
            <TabsTrigger value="text">
              <Type /> Văn bản
            </TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="pt-4">
            <form
              key={file.version}
              action={async (fd) => {
                await file.action(fd);
                setFileNames([]);
              }}
              className="grid gap-3"
            >
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors hover:border-primary/50 hover:bg-primary/5">
                <FileUp className="size-6 text-muted-foreground" />
                <span className="text-sm font-medium">Bấm để chọn file</span>
                <span className="text-xs text-muted-foreground">PDF, DOCX, TXT, MD, CSV · tối đa 10MB mỗi file</span>
                <input
                  type="file"
                  name="files"
                  multiple
                  accept=".pdf,.docx,.txt,.md,.csv"
                  className="sr-only"
                  onChange={(e) => setFileNames(Array.from(e.target.files ?? []).map((f) => f.name))}
                />
              </label>
              {fileNames.length > 0 && (
                <ul className="space-y-1 text-sm">
                  {fileNames.map((n) => (
                    <li key={n} className="truncate text-muted-foreground">
                      • {n}
                    </li>
                  ))}
                </ul>
              )}
              <ErrorText state={file.state} />
              <Button type="submit" disabled={file.pending || fileNames.length === 0}>
                {file.pending && <Loader2 className="animate-spin" />}
                Tải lên
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="url" className="pt-4">
            <form key={url.version} action={url.action} className="grid gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="url">Địa chỉ trang web</Label>
                <Input id="url" name="url" type="url" placeholder="https://…" required />
                <p className="text-xs text-muted-foreground">
                  Ví dụ: trang giới thiệu, bảng giá, chính sách trên website hoặc fanpage của HTX.
                </p>
              </div>
              <ErrorText state={url.state} />
              <Button type="submit" disabled={url.pending}>
                {url.pending && <Loader2 className="animate-spin" />}
                Thêm link
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="text" className="pt-4">
            <form key={text.version} action={text.action} className="grid gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="title">Tiêu đề</Label>
                <Input id="title" name="title" placeholder="Ví dụ: Bảng giá thuê xe 2026" required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="content">Nội dung</Label>
                <Textarea
                  id="content"
                  name="content"
                  rows={8}
                  placeholder="Dán hoặc gõ nội dung…"
                  required
                />
              </div>
              <ErrorText state={text.state} />
              <Button type="submit" disabled={text.pending}>
                {text.pending && <Loader2 className="animate-spin" />}
                Lưu văn bản
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
