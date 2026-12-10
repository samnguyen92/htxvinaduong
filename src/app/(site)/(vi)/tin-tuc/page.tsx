import { NewsView, newsMetadata } from "../../_views/news";

export const metadata = newsMetadata("vi");

export default async function NewsPage(props: PageProps<"/tin-tuc">) {
  return <NewsView lang="vi" searchParams={await props.searchParams} />;
}
