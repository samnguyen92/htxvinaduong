/**
 * Nén sẵn ảnh minh hoạ cho website (next.config đặt images.unoptimized: Vercel không nén lại).
 *
 *   npx tsx scripts/optimize-photos.ts <thư mục ảnh gốc>
 *
 * Thư mục ảnh gốc chứa các tệp đặt tên theo khung ảnh (đuôi .jpg/.jpeg/.png/.webp), ví dụ `driver-hero.jpg`.
 * Mỗi ảnh được cắt theo tỉ lệ của khung (giữ phần `focus`), xuất AVIF + WebP ở nhiều chiều rộng vào
 * `public/photos/`, kèm ảnh mờ siêu nhỏ (base64) hiện trong lúc tải. Kết quả ghi vào `src/lib/site/photos.ts`.
 * Ảnh gốc không đưa vào kho mã.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

type Slot = {
  ratio: [number, number];
  widths: number[];
  focus?: "center" | "attention" | "north" | "south" | "east" | "west";
  /** Chất lượng AVIF (mặc định 50; WebP tự cộng thêm). Ảnh nền có lớp phủ tối dùng thấp hơn. */
  quality?: number;
};

/** Các khung ảnh. Chiều rộng lớn nhất ≈ chiều rộng hiển thị tối đa × 2 (màn hình Retina), không quá ảnh gốc. */
const SLOTS: Record<string, Slot> = {
  // Ảnh nền đầu trang tài xế (toàn màn hình).
  "driver-hero": { ratio: [16, 9], widths: [640, 960, 1280, 1920, 2400], focus: "attention" },
  // Ảnh cạnh danh sách ưu điểm.
  "driver-fleet": { ratio: [4, 5], widths: [400, 640, 960, 1200], focus: "attention" },
  // Nền dải "Các bước đăng ký" (phủ màu tối).
  "driver-road": { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center" },
  // Ảnh cạnh phần hồ sơ.
  "driver-docs": { ratio: [4, 3], widths: [400, 640, 960, 1200], focus: "attention" },
  // Nền phần form đăng ký (phủ màu tối).
  "driver-night": { ratio: [16, 9], widths: [640, 1280, 1920], focus: "center" },
  // Trang chủ: ảnh nền đầu trang (toàn màn hình).
  "home-hero": { ratio: [16, 9], widths: [640, 960, 1280, 1920, 2400], focus: "center", quality: 38 },
  // Trang chủ: ảnh cạnh phần giới thiệu ngắn.
  "home-about": { ratio: [4, 3], widths: [400, 640, 960, 1200], focus: "attention" },
  // Khối liên hệ cuối trang (dùng chung nhiều trang, phủ màu tối).
  cta: { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center" },
  // Trang danh sách dịch vụ: ảnh nền đầu trang (phủ màu tối).
  "services-hero": { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center", quality: 40 },
  // Trang Giới thiệu: nền đầu trang (phủ màu tối) và ảnh cạnh phần "Chúng tôi là ai".
  "about-hero": { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center", quality: 40 },
  "about-who": { ratio: [4, 3], widths: [400, 640, 960, 1200], focus: "attention" },
  // Trang Liên hệ: nền đầu trang (phủ màu tối).
  "contact-hero": { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center", quality: 40 },
  // Nền đầu trang Sản phẩm, Đối tác, Tin tức (phủ màu tối).
  "products-hero": { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center", quality: 40 },
  "partners-hero": { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center", quality: 40 },
  "news-hero": { ratio: [21, 9], widths: [640, 1280, 1920], focus: "center", quality: 40 },
};

/**
 * Ảnh từng dịch vụ: tệp `svc-<đường dẫn dịch vụ>` (ví dụ `svc-dang-ky-grab.jpg`).
 * Dùng ở thẻ dịch vụ (nhỏ) và nền đầu trang chi tiết (toàn màn hình, phủ màu tối).
 */
const SERVICE_SLOT: Slot = { ratio: [16, 9], widths: [400, 640, 960, 1280, 1920], focus: "attention", quality: 45 };

const OUT_DIR = path.join("public", "photos");
const MANIFEST = path.join("src", "lib", "site", "photos.ts");

async function main() {
  const srcDir = process.argv[2];
  if (!srcDir || !existsSync(srcDir)) throw new Error("Cần đường dẫn thư mục ảnh gốc.");
  mkdirSync(OUT_DIR, { recursive: true });
  const files = readdirSync(srcDir);
  type Entry = { widths: number[]; width: number; height: number; blur: string };
  // Giữ ảnh đã nén trước đó khi lần này không có ảnh gốc của khung đó (chỉ cần đưa ảnh muốn đổi).
  const out: Record<string, Entry> = {};
  if (existsSync(MANIFEST)) {
    const m = readFileSync(MANIFEST, "utf8").match(/PHOTOS: Record<PhotoName, PhotoInfo> = (\{[\s\S]*\});\s*$/);
    if (m) Object.assign(out, JSON.parse(m[1]!) as Record<string, Entry>);
  }
  let total = 0;

  const slots: Record<string, Slot> = { ...SLOTS };
  for (const name of [...files.map((f) => path.parse(f).name), ...Object.keys(out)]) {
    if (/^svc-[a-z0-9-]+$/.test(name)) slots[name] = SERVICE_SLOT;
  }
  for (const [name, slot] of Object.entries(slots)) {
    const file = files.find((f) => path.parse(f).name === name && /\.(jpe?g|png|webp|avif)$/i.test(f));
    if (!file) {
      console.log(`- ${name}: ${out[name] ? "giữ ảnh đã nén" : "chưa có ảnh, bỏ qua"}`);
      continue;
    }
    // Đổi ảnh: xoá các cỡ cũ của khung này trước khi xuất lại.
    for (const f of readdirSync(OUT_DIR)) if (f.startsWith(`${name}-`)) rmSync(path.join(OUT_DIR, f));
    const input = sharp(path.join(srcDir, file)).rotate();
    const meta = await input.metadata();
    const [rw, rh] = slot.ratio;
    // Khung lớn nhất cắt được từ ảnh gốc theo đúng tỉ lệ.
    const maxW = Math.min(meta.width!, Math.floor((meta.height! * rw) / rh));
    const widths = slot.widths.filter((w) => w <= maxW);
    if (!widths.length || widths.at(-1)! < maxW * 0.9) widths.push(Math.min(maxW, slot.widths.at(-1)!));
    const uniq = [...new Set(widths)].sort((a, b) => a - b);

    for (const w of uniq) {
      const h = Math.round((w * rh) / rw);
      const base = sharp(path.join(srcDir, file))
        .rotate()
        .resize(w, h, { fit: "cover", position: slot.focus === "attention" ? sharp.strategy.attention : (slot.focus ?? "center") })
        .toColorspace("srgb"); // sharp mặc định bỏ EXIF/GPS của ảnh gốc
      const avif = await base.clone().avif({ quality: slot.quality ?? 50, effort: 6 }).toBuffer();
      const webp = await base.clone().webp({ quality: (slot.quality ?? 50) + 22, effort: 6 }).toBuffer();
      writeFileSync(path.join(OUT_DIR, `${name}-${w}.avif`), avif);
      writeFileSync(path.join(OUT_DIR, `${name}-${w}.webp`), webp);
      total += avif.length + webp.length;
      console.log(`  ${name}-${w}: avif ${(avif.length / 1024).toFixed(0)} KB · webp ${(webp.length / 1024).toFixed(0)} KB`);
    }
    const tiny = await sharp(path.join(srcDir, file))
      .rotate()
      .resize(24, Math.round((24 * rh) / rw), { fit: "cover" })
      .webp({ quality: 40 })
      .toBuffer();
    const largest = uniq.at(-1)!;
    out[name] = { widths: uniq, width: largest, height: Math.round((largest * rh) / rw), blur: `data:image/webp;base64,${tiny.toString("base64")}` };
    console.log(`✓ ${name} (${file}, gốc ${meta.width}×${meta.height})`);
  }

  writeFileSync(
    MANIFEST,
    `// Tệp do scripts/optimize-photos.ts tạo. Không sửa tay: chạy lại công cụ khi đổi ảnh.\n` +
      `export type PhotoName = ${Object.keys(out).map((k) => JSON.stringify(k)).join(" | ") || "never"};\n\n` +
      `export type PhotoInfo = { widths: number[]; width: number; height: number; blur: string };\n\n` +
      `export const PHOTOS: Record<PhotoName, PhotoInfo> = ${JSON.stringify(out, null, 2)};\n`,
  );
  console.log(`Tổng dung lượng xuất: ${(total / 1024).toFixed(0)} KB → ${OUT_DIR}, danh sách: ${MANIFEST}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
