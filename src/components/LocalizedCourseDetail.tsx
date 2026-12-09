"use client";

import { useLang } from "@/components/LangProvider";
import { localizedField } from "@/lib/i18n";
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
  manualEnabled,
  loggedIn,
}: {
  course: PublicCourse;
  levels: PublicCourseLevel[];
  lessons: PublicCourseLesson[];
  videos: Array<{ lesson_id: string; lang: "ar" | "en" }>;
  stripeEnabled: boolean;
  manualEnabled: boolean;
  loggedIn: boolean;
}) {
  const { lang, tr } = useLang();
  const upcoming = lessons.filter((lesson) => lessonContentState(lesson, videos.filter((video) => video.lesson_id === lesson.id)).upcoming).length;
  return (
    <div>
      <section className="hero"><div className="hero-art user-select-none">ك</div><div className="container" style={{ padding: "56px 20px", display: "grid", gap: 30, gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", alignItems: "center" }}><div><span className="kicker">{tr("كورس")}</span><h1 style={{ fontSize: "clamp(28px,4.4vw,46px)", marginTop: 16 }}>{localizedField(lang, { ar: course.title_ar, en: course.title_en })}</h1>{localizedField(lang, { ar: course.subtitle_ar, en: course.subtitle_en }) && <p className="muted" style={{ fontSize: 17, marginTop: 10 }}>{localizedField(lang, { ar: course.subtitle_ar, en: course.subtitle_en })}</p>}<div style={{ display: "flex", gap: 14, marginTop: 18, flexWrap: "wrap" }} className="muted"><span>📚 {levels.length} {tr("مستويات")}</span><span>🎬 {lessons.length} {tr("دروس")}</span>{upcoming > 0 && <span>⏳ {upcoming} {tr("قادم")}</span>}<span>🔒 {tr("فيديوهات محمية")}</span></div></div><div className="card pad"><EnrollBox courseId={course.id} slug={course.slug} priceCents={course.price_cents} isFree={course.is_free} loggedIn={loggedIn} stripeEnabled={stripeEnabled} manualEnabled={manualEnabled} /></div></div></section>
      <section className="container" style={{ padding: "50px 20px" }}><h2 className="section-title">{tr("محتوى الكورس — المستويات")}</h2><p className="section-sub" style={{ marginBottom: 24 }}>{tr("المستويات متسلسلة: يُفتح المستوى التالي بعد إكمال السابق 100% (ما لم يمنحك الأستاذ استثناءً).")}</p><div style={{ display: "grid", gap: 16 }}>{levels.map((level, index) => { const items = lessons.filter((lesson) => lesson.level_id === level.id); return <div key={level.id} className="card pad"><div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}><span className="chip chip-accent" style={{ fontSize: 15, padding: "6px 16px" }}>{index + 1}</span><div style={{ flex: 1 }}><div className="font-head" style={{ fontSize: 20, fontWeight: 700 }}>{localizedField(lang, { ar: level.title_ar, en: level.title_en })}</div>{localizedField(lang, { ar: level.description_ar, en: level.description_en }) && <div className="muted" style={{ fontSize: 14 }}>{localizedField(lang, { ar: level.description_ar, en: level.description_en })}</div>}</div>{level.is_free ? <span className="chip chip-gold">{tr("مجاني")}</span> : level.price_cents != null ? <strong>{money(level.price_cents)}</strong> : null}</div><div style={{ display: "grid", gap: 12, marginTop: 16 }}>{(Object.keys(SUBSECTION_COPY) as Array<keyof typeof SUBSECTION_COPY>).map((subsection) => { const entries = items.filter((item) => item.subsection === subsection); if (!entries.length) return null; return <div key={subsection} style={{ display: "grid", gap: 6 }}><span className="chip" style={{ width: "fit-content" }}>{tr(SUBSECTION_COPY[subsection])}</span>{entries.map((entry) => { const state = lessonContentState(entry, videos.filter((video) => video.lesson_id === entry.id)); return <div key={entry.id} style={{ display: "flex", alignItems: "center", gap: 8, paddingInlineStart: 6, fontSize: 14.5, flexWrap: "wrap" }}><span style={{ width: 16, color: "var(--muted)" }}>{state.upcoming ? "◌" : "●"}</span><span style={{ flex: 1 }}>{localizedField(lang, { ar: entry.title_ar, en: entry.title_en })}</span>{state.upcoming ? <span className="chip chip-lock">⏳ {tr("قادم")}</span> : <span className="chip chip-gold">{tr("متاح")}</span>}{state.hasAr && <span className="chip" style={{ fontSize: 10.5 }}>AR</span>}{state.hasEn && <span className="chip" style={{ fontSize: 10.5 }}>EN</span>}{entry.is_free_preview && <span className="chip" style={{ fontSize: 10.5 }}>{tr("معاينة")}</span>}</div>; })}</div>; })}</div></div>; })}</div></section>
    </div>
  );
}
