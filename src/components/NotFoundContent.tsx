"use client";

import LocalizedLink from "@/components/LocalizedLink";
import { useLang } from "@/components/LangProvider";

export default function NotFoundContent() {
  const { tr } = useLang();
  return (
    <section className="container">
      <div className="empty-state not-found">
        <span className="not-found-mark" aria-hidden="true" dir="ltr">404</span>
        <span className="eyebrow">{tr("ملوكي")}</span>
        <h1 className="section-title">{tr("الصفحة غير موجودة")}</h1>
        <p className="muted">{tr("رابط غير صحيح أو أن الصفحة نُقلت أو حُذفت.")}</p>
        <div className="not-found-actions">
          <LocalizedLink className="btn btn-primary" href="/">{tr("العودة إلى الرئيسية")}</LocalizedLink>
          <LocalizedLink className="btn btn-outline" href="/courses">{tr("تصفح الكورسات")}</LocalizedLink>
        </div>
      </div>
    </section>
  );
}
