import type { Metadata, Viewport } from "next";
import "./globals.css";
import { dirFor } from "@/lib/i18n";
import { requestLang, requestPath } from "@/lib/request-locale";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [lang, path] = await Promise.all([requestLang(), requestPath()]);
  return buildPageMetadata({ lang, path });
}

export const viewport: Viewport = {
  themeColor: "#F5F2ED",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await requestLang();
  return (
    <html lang={lang} dir={dirFor(lang)}>
      <body>{children}</body>
    </html>
  );
}
