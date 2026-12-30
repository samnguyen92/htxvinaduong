import { cn } from "cn";
import { PHOTOS, type PhotoName } from "@/lib/site/photos";

/**
 * Ảnh đã nén sẵn (scripts/optimize-photos.ts): AVIF, dự phòng WebP, nhiều chiều rộng để trình duyệt tự chọn.
 * Có sẵn width/height (không nhảy bố cục) và nền mờ siêu nhỏ trong lúc tải.
 * `priority`: ảnh đầu trang (tải ngay, ưu tiên cao); còn lại tải lười.
 */
export function Photo({
  name,
  alt,
  sizes,
  priority,
  className,
}: {
  name: PhotoName;
  alt: string;
  /** Thuộc tính `sizes` của ảnh, ví dụ "100vw" hoặc "(min-width: 1024px) 40vw, 100vw". */
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const p = PHOTOS[name];
  const set = (ext: string) => p.widths.map((w) => `/photos/${name}-${w}.${ext} ${w}w`).join(", ");
  return (
    <picture>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      <img
        src={`/photos/${name}-${p.widths.at(-1)}.webp`}
        alt={alt}
        width={p.width}
        height={p.height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding={priority ? "sync" : "async"}
        className={cn("bg-muted bg-cover object-cover", className)}
        style={{ backgroundImage: `url(${p.blur})` }}
      />
    </picture>
  );
}

export function hasPhoto(name: string): name is PhotoName {
  return Object.hasOwn(PHOTOS, name);
}

/** Ảnh của một dịch vụ (`svc-<đường dẫn tiếng Việt>`), hoặc null khi dịch vụ chưa có ảnh. */
export function servicePhoto(serviceId: string): PhotoName | null {
  const name = `svc-${serviceId}`;
  return hasPhoto(name) ? name : null;
}
