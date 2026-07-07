import { redirect } from "next/navigation";
import { homeRedirectHref, type SearchParams } from "./insider-trades/_lib/config.ts";

export const dynamic = "force-dynamic";

type HomeProps = {
  searchParams?: SearchParams;
};

export default async function Home({ searchParams }: HomeProps = {}) {
  redirect(homeRedirectHref(await searchParams));
}
