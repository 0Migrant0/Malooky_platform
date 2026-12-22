"use client";

import { useLang } from "@/components/LangProvider";
import { localizedField, type VideoLang } from "@/lib/i18n";
import { money } from "@/lib/ui";
import { lessonContentState } from "@/lib/content-tree";
import type { PublicCourse, PublicCourseLevel, PublicCourseLesson } from "@/lib/types";
import EnrollBox from "@/app/(site)/courses/[slug]/EnrollBox";

const SUBSECTION_COPY = {
  exercises: "تمارين (فيديوهات + درايف)",
  writing: "طريقة كتابة توضيحية",
  mistakes: "الأخطاء الشائعة",
  feedback: "الفيد باك",
  faq: "الأسئلة الأكثر شيوعاً",
} as const;

export default function LocalizedCourseDetail({
  course,
  levels,
  lessons,
  videos,
  stripeEnabled,
  demoPayment,
  manualEnabled,
  loggedIn,
  enrolled,
}: {
  course: PublicCourse;
  levels: PublicCourseLevel[];
  lessons: PublicCourseLesson[];
  videos: Array<{ lesson_id: string; lang: VideoLang }>;
  stripeEnabled: boolean;
  demoPayment: boolean;
  manualEnabled: boolean;
  loggedIn: boolean;
  enrolled: boolean;
}) {
  const { lang, tr } = useLang();
  const upcoming = lessons.filter((lesson) => lessonContentState(lesson, videos.filter((video) => video.lesson_id === lesson.id)).upcoming).length;
  const subtitle = localizedField(lang, { ar: course.subtitle_ar, en: course.subtitle_en, zh: course.subtitle_zh });
  return (
    <div>
      <section className="hero">
        <div className="hero-art user-select-none" aria-hidden="true">ك</div>
        <div className="container editorial-split" style={{ paddingBlock: "clamp(40px, 6vw, 84px)", alignItems: "start" }}>
          <div className="editorial-stack" style={{ paddingTop: 8 }}>
            <span className="eyebrow">
              <span dir="ltr">01</span> · {tr("كورس")}
            </span>
            <h1 className="page-hero-title" style={{ marginTop: 4 }}>{localizedField(lang, { ar: course.title_ar, en: course.title_en, zh: course.title_zh })}</h1>
            {subtitle && <p className="lead" style={{ fontSize: "clamp(16px, 1.4vw, 19px)" }}>{subtitle}</p>}
            <div className="hud" style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 6 }}>
              <span>{levels.length} {tr("مستويات")}</span>
              <span>{lessons.length} {tr("دروس")}</span>
              {upcoming > 0 && <span>{upcoming} {tr("قادم")}</span>}
              <span>{tr("فيديوهات محمية")}</span>
            </div>
          </div>
          <div className="card pad">
            <EnrollBox courseId={course.id} slug={course.slug} priceCents={course.price_cents} isFree={course.is_free} loggedIn={loggedIn} enrolled={enrolled} stripeEnabled={stripeEnabled} demoPayment={demoPayment} manualEnabled={manualEnabled} />
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="chapter-head">
          <span className="eyebrow">{tr("المسار التعليمي")}</span>
          <h2 className="section-title">{tr("محتوى الكورس — المستويات")}</h2>
          <p className="section-sub">{tr("المستويات متسلسلة: يُفتح المستوى التالي بعد إكمال السابق 100% (ما لم يمنحك الأستاذ استثناءً).")}</p>
        </div>
        <div>
          {levels.map((level, index) => {
            const items = lessons.filter((lesson) => lesson.level_id === level.id);
            const description = localizedField(lang, { ar: level.description_ar, en: level.description_en, zh: level.description_zh });
            return (
              <div key={level.id} className="level-block">
                <div className="level-head">
                  <span className="level-no" dir="ltr">{String(index + 1).padStart(2, "0")}</span>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div className="font-head" style={{ fontSize: "clamp(20px, 2vw, 26px)", fontWeight: 500, lineHeight: 1.35 }}>{localizedField(lang, { ar: level.title_ar, en: level.title_en, zh: level.title_zh })}</div>
                    {description && <div className="muted" style={{ fontSize: 14.5, marginTop: 4, lineHeight: 1.85 }}>{description}</div>}
                  </div>
                  {level.is_free ? <span className="chip chip-gold">{tr("مجاني")}</span> : level.price_cents != null ? <strong>{money(level.price_cents)}</strong> : null}
                </div>
                <div style={{ display: "grid", gap: 14, marginTop: 20 }}>
                  {(Object.keys(SUBSECTION_COPY) as Array<keyof typeof SUBSECTION_COPY>).map((subsection) => {
                    const entries = items.filter((item) => item.subsection === subsection);
                    if (!entries.length) return null;
                    return (
                      <div key={subsection} style={{ display: "grid", gap: 4 }}>
                        <span className="chip" style={{ width: "fit-content", marginBottom: 4 }}>{tr(SUBSECTION_COPY[subsection])}</span>
                        {entries.map((entry) => {
                          const state = lessonContentState(entry, videos.filter((video) => video.lesson_id === entry.id));
                          return (
                            <div key={entry.id} className="lesson-line" style={{ flexWrap: "wrap", opacity: state.upcoming ? 0.75 : 1 }}>
                              <span className="lesson-dot" aria-hidden="true" style={{ background: state.upcoming ? "var(--muted)" : "var(--gold)" }} />
                              <span style={{ flex: 1 }}>{localizedField(lang, { ar: entry.title_ar, en: entry.title_en, zh: entry.title_zh })}</span>
                              {state.upcoming ? <span className="chip chip-lock">⏳ {tr("قادم")}</span> : <span className="chip chip-gold">{tr("متاح")}</span>}
                              {state.hasAr && <span className="chip" style={{ fontSize: 10.5 }}>AR</span>}
                              {state.hasEn && <span className="chip" style={{ fontSize: 10.5 }}>EN</span>}
                              {state.hasZh && <span className="chip" style={{ fontSize: 10.5 }}>ZH</span>}
                              {entry.is_free_preview && <span className="chip" style={{ fontSize: 10.5 }}>{tr("معاينة")}</span>}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
