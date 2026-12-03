import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

/**
 * Hiển thị nội dung bài viết (Markdown). Không cho phép HTML thô nên an toàn với nội dung người dùng nhập.
 * Dùng được ở cả Server Component (website) lẫn Client Component (xem trước trong trình soạn bài).
 */
const components: Components = {
  h2: (p) => <h2 className="mt-10 mb-3 text-2xl font-bold tracking-tight" {...p} />,
  h3: (p) => <h3 className="mt-8 mb-2 text-xl font-semibold" {...p} />,
  h4: (p) => <h4 className="mt-6 mb-2 text-lg font-semibold" {...p} />,
  p: (p) => <p className="my-4 leading-relaxed" {...p} />,
  ul: (p) => <ul className="my-4 list-disc space-y-1.5 pl-6" {...p} />,
  ol: (p) => <ol className="my-4 list-decimal space-y-1.5 pl-6" {...p} />,
  li: (p) => <li className="pl-1 marker:text-primary" {...p} />,
  a: ({ href, ...p }) => {
    const external = href?.startsWith("http");
    return (
      <a
        href={href}
        className="font-medium text-primary underline underline-offset-2"
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        {...p}
      />
    );
  },
  blockquote: (p) => <blockquote className="my-5 border-l-4 border-primary/60 bg-muted/50 py-2 pr-4 pl-4 italic" {...p} />,
  hr: () => <hr className="my-8" />,
  // eslint-disable-next-line @next/next/no-img-element -- ảnh đã được thu nhỏ khi tải lên, không cần bộ tối ưu ảnh
  img: ({ src, alt }) => <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" className="my-6 w-full rounded-xl border" />,
  table: (p) => (
    <div className="my-5 overflow-x-auto">
      <table className="w-full border-collapse text-sm" {...p} />
    </div>
  ),
  th: (p) => <th className="border bg-muted px-3 py-2 text-left font-semibold" {...p} />,
  td: (p) => <td className="border px-3 py-2" {...p} />,
  code: (p) => <code className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]" {...p} />,
};

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("text-[16px] text-foreground/90", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
