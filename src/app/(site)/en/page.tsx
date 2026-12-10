import { HomeView, homeMetadata } from "../_views/home";

export const revalidate = 3600;
export const metadata = homeMetadata("en");

export default function HomePageEn() {
  return <HomeView lang="en" />;
}
