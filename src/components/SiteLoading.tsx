"use client";

import { useLang } from "@/components/LangProvider";

/** Shown in the main area while a page loads. The header and footer stay visible. */
export default function SiteLoading() {
  const { tr } = useLang();
  return (
    <section className="container" aria-busy="true">
      <div className="page-loading" role="status" aria-live="polite">
        <div className="page-loading-bar" aria-hidden="true" />
        <p className="muted">{tr("جارٍ التحميل…")}</p>
        <div className="page-loading-lines" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    </section>
  );
}
