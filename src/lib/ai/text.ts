import "server-only";
import { parse } from "node-html-parser";

/** Chuẩn hoá khoảng trắng nhưng giữ ngắt đoạn. */
export function normalizeText(s: string) {
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Cắt văn bản thành các đoạn ~size ký tự, ưu tiên cắt ở ranh giới đoạn/câu,
 * có phần chồng lấn để không mất ngữ cảnh giữa hai đoạn.
 */
export function chunkText(text: string, size = 1000, overlap = 150): string[] {
  const clean = normalizeText(text);
  if (clean.length <= size) return clean ? [clean] : [];

  // Tách thành các "câu" nhỏ trước, sau đó gom lại.
  const pieces = clean
    .split(/\n\n+/)
    .flatMap((p) => (p.length > size ? p.split(/(?<=[.!?…])\s+|\n/) : [p]))
    .flatMap((p) => {
      if (p.length <= size) return [p];
      const parts: string[] = [];
      for (let i = 0; i < p.length; i += size) parts.push(p.slice(i, i + size));
      return parts;
    })
    .filter(Boolean);

  const chunks: string[] = [];
  let cur = "";
  for (const piece of pieces) {
    if (cur && cur.length + piece.length + 1 > size) {
      chunks.push(cur.trim());
      const tail = cur.slice(-overlap);
      const cut = tail.search(/\s/);
      cur = (cut >= 0 ? tail.slice(cut + 1) : "") + "\n";
    }
    cur += (cur && !cur.endsWith("\n") ? "\n" : "") + piece;
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

export const SUPPORTED_FILE_TYPES = ".pdf,.docx,.txt,.md,.csv";

export async function extractFromFile(name: string, mime: string, buf: Buffer): Promise<string> {
  const ext = name.toLowerCase().split(".").pop();
  if (ext === "pdf" || mime === "application/pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return normalizeText(text);
  }
  if (ext === "docx") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return normalizeText(value);
  }
  if (["txt", "md", "csv"].includes(ext ?? "") || mime.startsWith("text/")) {
    return normalizeText(buf.toString("utf8"));
  }
  throw new Error("Định dạng chưa hỗ trợ. Hãy dùng PDF, DOCX, TXT, MD hoặc CSV.");
}

export async function extractFromUrl(url: string): Promise<{ title: string; text: string }> {
  const u = new URL(url);
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("Chỉ hỗ trợ link http/https");
  // Không cho tải địa chỉ nội bộ của máy chủ.
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$)/i.test(u.hostname)) {
    throw new Error("Không hỗ trợ địa chỉ nội bộ");
  }
  const res = await fetch(u, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; VinaduongBot/1.0)" },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Không tải được trang (HTTP ${res.status})`);
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("application/pdf")) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { title: u.pathname.split("/").pop() || u.hostname, text: await extractFromFile("x.pdf", type, buf) };
  }
  const html = await res.text();
  const root = parse(html);
  const title = root.querySelector("title")?.text.trim() || u.hostname;
  root.querySelectorAll("script,style,noscript,svg,nav,footer,header,iframe,form").forEach((n) => n.remove());
  const main = root.querySelector("main") ?? root.querySelector("article") ?? root.querySelector("body") ?? root;
  // Thêm ngắt dòng sau các thẻ khối để giữ cấu trúc đoạn.
  main.querySelectorAll("p,div,li,h1,h2,h3,h4,h5,h6,tr,br,section").forEach((n) => n.insertAdjacentHTML("afterend", "\n"));
  return { title, text: normalizeText(main.text) };
}
