import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, Lock } from "lucide-react";
import { getSessionMember } from "@/lib/members";
import { MEMBER_TYPE_LABELS } from "@/lib/members-shared";
import { getSiteInfo } from "@/lib/site/info";
import { logoutMember } from "../actions";
import { AuthCard } from "../_parts/ui";

export const metadata: Metadata = { title: "Tài khoản thành viên", robots: { index: false } };

export default async function Page() {
  const me = await getSessionMember();
  if (!me) redirect("/thanh-vien/dang-nhap");
  if (me.status === "active") redirect("/thanh-vien");
  const info = await getSiteInfo("vi");
  const pending = me.status === "pending";
  return (
    <AuthCard
      title={pending ? "Đang chờ duyệt" : "Tài khoản chưa dùng được"}
      text={
        pending
          ? `Cảm ơn ${me.name} đã đăng ký làm ${MEMBER_TYPE_LABELS[me.type].toLowerCase()}. Quản trị viên sẽ duyệt trong giờ làm việc; sau đó bạn đăng nhập lại để lấy link giới thiệu.`
          : `Tài khoản ${me.status === "locked" ? "đã bị khoá" : "chưa được duyệt"}. Vui lòng liên hệ ${info.hotlineDisplay} để biết thêm.`
      }
    >
      <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-4 text-sm">
        {pending ? <Clock className="size-5 text-amber-600" /> : <Lock className="size-5 text-muted-foreground" />}
        <span>
          Số điện thoại: <b>{me.phone}</b>
          <br />
          Cần gấp: gọi{" "}
          <a href={info.telHref} className="font-medium text-primary">
            {info.hotlineDisplay}
          </a>
        </span>
      </div>
      <div className="mt-5 flex gap-2">
        <Link href="/thanh-vien" className="flex-1 rounded-full border py-2.5 text-center text-sm font-medium hover:bg-muted">
          Kiểm tra lại
        </Link>
        <form action={logoutMember} className="flex-1">
          <button className="w-full rounded-full border py-2.5 text-sm font-medium hover:bg-muted">Đăng xuất</button>
        </form>
      </div>
    </AuthCard>
  );
}
