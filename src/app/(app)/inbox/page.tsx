import { requireUser } from "@/lib/auth";
import { InboxApp } from "./inbox-app";

// Server Action trên trang này có thể gọi AI / nền tảng nhắn tin (Vercel mặc định giới hạn thời gian chạy).
export const maxDuration = 60;

export const metadata = { title: "Hộp thư" };

export default async function Page(props: PageProps<"/inbox">) {
  const user = await requireUser();
  const { c } = await props.searchParams;
  return <InboxApp initialId={typeof c === "string" ? c : null} currentUserId={user.id} />;
}
