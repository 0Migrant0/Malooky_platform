"use client";

import Link from "@/components/LocalizedLink";
import type { Course } from "@/lib/types";
import { money } from "@/lib/ui";
import { useLang } from "@/components/LangProvider";
import { localizedField } from "@/lib/i18n";

export default function LocalizedCourseCard({
  course,
  levelsCount,
  enrolled = false,
}: {
  course: Course;
  levelsCount: number;
  enrolled?: boolean;
}) {
  const { lang } = useLang();
  const title = localizedField(lang, { ar: course.title_ar, en: course.title_en, zh: course.title_zh });
  const subtitle = localizedField(lang, { ar: course.subtitle_ar, en: course.subtitle_en, zh: course.subtitle_zh });
  const labels = {
    ar: ["جديد", "مستويات", "مجاني", "متابعة التعلم"],
    en: ["New", "levels", "Free", "Continue learning"],
    zh: ["新课", "个阶段", "免费", "继续学习"],
  }[lang];

  return (
    <Link href={enrolled ? `/learn/${course.slug}` : `/courses/${course.slug}`} className="course-card">
      <div className="course-cover">
        {course.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.cover_url} alt={title} loading="lazy" />
        ) : (
          <div className="placeholder-art" style={{ width: "100%", height: "100%" }} aria-hidden="true">
            <span style={{ fontSize: 72 }}>م</span>
          </div>
        )}
        {course.is_new && (
          <span className="chip chip-gold" style={{ position: "absolute", top: 12, insetInlineEnd: 12, background: "var(--bg)" }}>{labels[0]}</span>
        )}
      </div>
      <div className="course-card-body">
        <div className="course-card-title">{title}</div>
        {subtitle && <p className="muted course-card-sub">{subtitle}</p>}
        <div className="course-card-foot">
          <span className="course-card-levels">{levelsCount} {labels[1]}</span>
          <span className={`course-card-price${enrolled ? " is-enrolled" : ""}`}>
            {enrolled ? labels[3] : course.is_free ? labels[2] : course.price_cents != null ? money(course.price_cents) : ""}
          </span>
        </div>
      </div>
    </Link>
  );
}
