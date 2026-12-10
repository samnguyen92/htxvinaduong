import Link from "next/link";
import Image from "next/image";

/** Nội dung trang 404 dùng chung cho website và đường dẫn không tồn tại. */
export function NotFoundView({ showLogo = false }: { showLogo?: boolean }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center sm:py-28">
      {showLogo && <Image src="/brand/logo-144.webp" alt="Vinaduong" width={72} height={72} className="mb-6" />}
      <p className="text-6xl font-bold tracking-tight text-primary">404</p>
      <h1 className="mt-4 text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-2 text-muted-foreground">
        Trang bạn tìm có thể đã bị gỡ hoặc đổi địa chỉ. Hãy quay về trang chủ hoặc xem các dịch vụ của Vinaduong.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Về trang chủ
        </Link>
        <Link href="/dich-vu" className="rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted">
          Xem dịch vụ
        </Link>
      </div>
    </div>
  );
}
