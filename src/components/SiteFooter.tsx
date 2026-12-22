"use client";

import LocalizedLink from "@/components/LocalizedLink";
import LocalizedCopy from "@/components/LocalizedCopy";
import { usePathname } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { languages } from "@/lib/i18n";
import { localizedPath, stripLangPrefix } from "@/lib/locale-path";
import { configuredSiteOrigin } from "@/lib/site-origin";

const siteOrigin = configuredSiteOrigin();

export default function SiteFooter() {
  const { lang } = useLang();
  const pathname = usePathname() || "/";
  const barePath = stripLangPrefix(pathname);

  return (
    <footer className="footer no-print">
      <div className="container">
        <div style={{ display: "grid", gap: "clamp(28px, 4vw, 48px)", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", alignItems: "start" }}>
          <div style={{ gridColumn: "span 1", minWidth: 220 }}>
            <div className="footer-name"><LocalizedCopy source="ملوكي" /></div>
            <p style={{ fontSize: 14, maxWidth: 320, marginTop: 14, color: "var(--muted)", lineHeight: 1.9 }}>
              <LocalizedCopy source="أكاديمية الكاليجرافيتي العربي — نعلّم فن الحرف الحديث خطوة بخطوة، مع متابعة مباشرة من الأستاذ." />
            </p>
          </div>
          <div>
            <div className="footer-head"><LocalizedCopy source="روابط" /></div>
            <div className="footer-links">
              <LocalizedLink href="/courses"><LocalizedCopy source="الكورسات" /></LocalizedLink>
              <LocalizedLink href="/consult"><LocalizedCopy source="استشارات" /></LocalizedLink>
              <LocalizedLink href="/donate"><LocalizedCopy source="تبرع" /></LocalizedLink>
              <LocalizedLink href="/login"><LocalizedCopy source="تسجيل الدخول" /></LocalizedLink>
            </div>
          </div>
          <div>
            <div className="footer-head"><LocalizedCopy source="ملاحظة أمان" /></div>
            <p style={{ fontSize: 13.5, margin: 0, color: "var(--muted)", lineHeight: 1.9 }}>
              <LocalizedCopy source="جميع الفيديوهات مشفّرة ومحمية بعلامة مائية لكل مشاهد — التحميل وإعادة النشر ممنوع ومحفوظ الحقوق." />
            </p>
          </div>
        </div>
        <div className="footer-end">
          <span>© {new Date().getFullYear()} <LocalizedCopy source="ملوكي" /> — <LocalizedCopy source="جميع الحقوق محفوظة" /></span>
          <span>LETTER / MOVEMENT / STUDIO</span>
          {siteOrigin && <a href={siteOrigin}>{new URL(siteOrigin).host}</a>}
        </div>
        <nav className="footer-langs" aria-label="Language">
          {languages.map((language) => (
            <a
              key={language.code}
              href={localizedPath(language.code, barePath)}
              hrefLang={language.code}
              lang={language.code}
              aria-current={lang === language.code ? "page" : undefined}
            >
              {language.labelNative}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
