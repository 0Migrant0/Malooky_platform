import type { Metadata } from "next";
import SiteChrome from "@/components/SiteChrome";
import NotFoundContent from "@/components/NotFoundContent";
import { notFoundMetadata } from "@/lib/seo";
import { requestLang } from "@/lib/request-locale";

/** Shown for any URL that matches no route. It sits in the root layout, so it adds the site header and footer itself. */
export async function generateMetadata(): Promise<Metadata> {
  return notFoundMetadata(await requestLang());
}

export default function NotFound() {
  return (
    <SiteChrome>
      <NotFoundContent />
    </SiteChrome>
  );
}
