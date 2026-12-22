import type { Metadata } from "next";
import NotFoundContent from "@/components/NotFoundContent";
import { notFoundMetadata } from "@/lib/seo";
import { requestLang } from "@/lib/request-locale";

/** Shown when a page inside the site calls notFound() (for example an unknown course slug). The site layout already supplies the header and footer. */
export async function generateMetadata(): Promise<Metadata> {
  return notFoundMetadata(await requestLang());
}

export default function SiteNotFound() {
  return <NotFoundContent />;
}
