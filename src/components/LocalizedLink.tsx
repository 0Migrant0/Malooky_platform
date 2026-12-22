"use client";

import Link from "next/link";
import { useLang } from "@/components/LangProvider";
import { localizedPath } from "@/lib/locale-path";

/** Next.js Link that keeps the current language prefix (/en, /zh) on internal links. */
export default function LocalizedLink({ href, ...rest }: React.ComponentProps<typeof Link>) {
  const { lang } = useLang();
  const target = typeof href === "string" ? localizedPath(lang, href) : href;
  return <Link href={target} {...rest} />;
}
