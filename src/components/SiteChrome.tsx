import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { LangProvider } from "@/components/LangProvider";
import CalligraffitiAtmosphere from "@/components/CalligraffitiAtmosphere";
import { requestLang } from "@/lib/request-locale";

/** Shared site shell: language provider, atmosphere, header, main, footer. */
export default async function SiteChrome({ children }: { children: React.ReactNode }) {
  const lang = await requestLang();
  return (
    <LangProvider initialLang={lang}>
      <CalligraffitiAtmosphere />
      <SiteHeader />
      <main style={{ minHeight: "70vh" }}>{children}</main>
      <SiteFooter />
    </LangProvider>
  );
}
