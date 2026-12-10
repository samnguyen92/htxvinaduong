import { NewsView, newsMetadata } from "../../_views/news";

export const metadata = newsMetadata("en");

export default async function NewsPage(props: PageProps<"/en/news">) {
  return <NewsView lang="en" searchParams={await props.searchParams} />;
}
