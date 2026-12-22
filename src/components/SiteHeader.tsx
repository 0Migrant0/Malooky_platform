"use client";

import LocalizedLink from "@/components/LocalizedLink";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { languages, localizeApiError } from "@/lib/i18n";
import { localizedPath, stripLangPrefix } from "@/lib/locale-path";
import { readApiResponse } from "@/lib/client-api";
import Image from "next/image";
import LocalizedCopy from "@/components/LocalizedCopy";

export default function SiteHeader() {
  const [liveMe, setLiveMe] = useState<{ email: string; role: string } | null>(null);
  const [sessionError, setSessionError] = useState(false);
  const [menu, setMenu] = useState(false);
  const { lang, tr, setLanguage } = useLang();
  const pathname = usePathname() || "/";
  const barePath = stripLangPrefix(pathname);
  const me = liveMe;

  useEffect(() => {
    setMenu(false);
  }, [pathname]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const response = await fetch("/api/me");
        const result = await readApiResponse(response, (data) => Object.hasOwn(data, "user"));
        if (!alive) return;
        if (!result.ok) {
          setSessionError(true);
          return;
        }
        const user = result.data.user;
        if (user && typeof user === "object" && "email" in user && "role" in user) {
          setLiveMe(user as { email: string; role: string });
        }
      } catch {
        if (alive) setSessionError(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  const L = {
    home: tr("الرئيسية"), courses: tr("الكورسات"), consult: tr("دروس خاصة"), donate: tr("تبرع"),
    login: tr("تسجيل الدخول"), dash: tr("اللوحة"), my: tr("كورساتي"), logout: tr("خروج"),
  };

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const result = await readApiResponse(response, (data) => data.ok === true);
      if (result.ok) window.location.href = localizedPath(lang, "/");
      else setSessionError(true);
    } catch {
      setSessionError(true);
    }
  }

  function switchLang(next: (typeof languages)[number]["code"]) {
    setLanguage(next);
  }

  const isActive = (href: string) => (href === "/" ? barePath === "/" : barePath.startsWith(href));

  const links = (
    <>
      <LocalizedLink className="nav-link" href="/" aria-current={isActive("/") ? "page" : undefined} onClick={() => setMenu(false)}>{L.home}</LocalizedLink>
      <LocalizedLink className="nav-link" href="/courses" aria-current={isActive("/courses") ? "page" : undefined} onClick={() => setMenu(false)}>{L.courses}</LocalizedLink>
      <LocalizedLink className="nav-link" href="/consult" aria-current={isActive("/consult") ? "page" : undefined} onClick={() => setMenu(false)}>{L.consult}</LocalizedLink>
      <LocalizedLink className="nav-link" href="/donate" aria-current={isActive("/donate") ? "page" : undefined} onClick={() => setMenu(false)}>{L.donate}</LocalizedLink>
    </>
  );

  return (
    <header className="site-header no-print">
      <div className="container header-inner">
        <LocalizedLink href="/" className="brand-lockup" aria-label={`${tr("ملوكي")} — ${L.home}`}>
          <Image className="brand-logo" src="/malooky-logo.jpg" alt="" width={40} height={40} priority />
          <span className="brand-wordmark">
            <strong><LocalizedCopy source="ملوكي" /></strong>
            <small>ACADEMY · STUDIO</small>
          </span>
        </LocalizedLink>
        <nav className="nav-desktop" aria-label={tr("القائمة")}>
          {links}
        </nav>
        <div className="header-actions">
          <select
            className="select language-select"
            aria-label={tr("اختر اللغة")}
            value={lang}
            onChange={(event) => switchLang(event.target.value as (typeof languages)[number]["code"])}
          >
            {languages.map((language) => <option key={language.code} value={language.code}>{language.labelNative}</option>)}
          </select>
          <div className="header-auth">
            {me ? (
              <>
                {me.role === "admin" && (
                  <LocalizedLink className="btn btn-ghost btn-sm" href="/dash">{L.dash}</LocalizedLink>
                )}
                <LocalizedLink className="btn btn-primary btn-sm" href="/my">{L.my}</LocalizedLink>
                <button className="btn btn-ghost btn-sm" onClick={logout}>{L.logout}</button>
              </>
            ) : (
              <LocalizedLink className="btn btn-primary btn-sm" href="/login">{L.login}</LocalizedLink>
            )}
          </div>
          <button
            className="btn btn-outline btn-sm nav-mobile-btn"
            aria-label={tr("القائمة")}
            aria-expanded={menu}
            onClick={() => setMenu((v) => !v)}
          >
            {menu ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {sessionError && (
        <div className="container" style={{ paddingBottom: 8 }}>
          <span role="alert" className="muted" style={{ fontSize: 12 }}>{localizeApiError(lang, undefined, "session")}</span>
        </div>
      )}
      {menu && (
        <nav className="nav-mobile" aria-label={tr("القائمة")}>
          {links}
          {me ? (
            <>
              {me.role === "admin" && <LocalizedLink className="nav-link" href="/dash" onClick={() => setMenu(false)}>{L.dash}</LocalizedLink>}
              <LocalizedLink className="nav-link" href="/my" onClick={() => setMenu(false)}>{L.my}</LocalizedLink>
              <button className="nav-link" onClick={logout}>{L.logout}</button>
            </>
          ) : (
            <LocalizedLink className="nav-link" href="/login" onClick={() => setMenu(false)}>{L.login}</LocalizedLink>
          )}
        </nav>
      )}
    </header>
  );
}
