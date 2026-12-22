"use client";

import { useLang } from "@/components/LangProvider";

type Props =
  | { kind: "courses-heading"; courseCount?: number; levelsCount?: number }
  | { kind: "no-courses" };

export default function LocalizedPageSection(props: Props) {
  const { tr, lang } = useLang();
  if (props.kind === "no-courses") {
    return (
      <div className="card pad courses-empty">
        <span className="empty-state-mark" aria-hidden="true">م</span>
        <p className="muted" style={{ margin: 0 }}>{tr("لا توجد كورسات منشورة بعد.")}</p>
      </div>
    );
  }
  return (
    <div className="courses-hero">
      <div className="chapter-head">
        <div className="eyebrow"><span>{tr("التعلم")}</span></div>
        <h1 className="section-title">{tr("الكورسات")}</h1>
        <p className="section-sub">{tr("كورسات متدرجة بمستويات مفتوحة بالتتابع — أكمل كل مستوى 100% لتفتح التالي.")}</p>
      </div>
      {typeof props.courseCount === "number" && (
        <dl className="courses-stats">
          <div>
            <dt>{tr("كورسات")}</dt>
            <dd>{props.courseCount}</dd>
          </div>
          {typeof props.levelsCount === "number" && (
            <div>
              <dt>{tr("مستويات")}</dt>
              <dd>{props.levelsCount}</dd>
            </div>
          )}
        </dl>
      )}
      {lang === "ar" && <span className="courses-hero-glyph" aria-hidden="true">ك</span>}
    </div>
  );
}
