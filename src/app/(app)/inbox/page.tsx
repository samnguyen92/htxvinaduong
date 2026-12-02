import { requireUser } from "@/lib/auth";
import { InboxApp } from "./inbox-app";

export const metadata = { title: "Hộp thư" };

export default async function Page(props: PageProps<"/inbox">) {
  const user = await requireUser();
  const { c } = await props.searchParams;
  return <InboxApp initialId={typeof c === "string" ? c : null} currentUserId={user.id} />;
}
