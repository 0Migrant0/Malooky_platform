"use client";

import Link from "@/components/LocalizedLink";
import { useLang } from "@/components/LangProvider";

export default function LocalizedLearnMessage({ kind, slug }: { kind: "empty" | "locked"; slug: string }) {
  const { tr } = useLang();
  if (kind === "empty") {
    return (
      <div className="container">
        <div className="empty-state" style={{ marginTop: "clamp(32px, 5vw, 64px)" }}>
          <span className="empty-state-mark" aria-hidden="true">◌</span>
          <p className="muted" style={{ margin: 0 }}>{tr("هذا الكورس لا يحتوي محتوى منشوراً بعد.")}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="container">
      <div className="empty-state" style={{ marginTop: "clamp(32px, 5vw, 64px)" }}>
        <span className="empty-state-mark" aria-hidden="true">م</span>
        <h1 className="section-title">{tr("هذا المستوى مقفل")}</h1>
        <p className="muted" style={{ maxWidth: 520, margin: 0 }}>{tr("أكمل المستوى السابق 100% لفتحه — أو تواصل مع الأستاذ لمنحك استثناءً.")}</p>
        <Link className="btn btn-primary" style={{ marginTop: 8 }} href={`/learn/${slug}`}>{tr("رجوع")}</Link>
      </div>
    </div>
  );
}
