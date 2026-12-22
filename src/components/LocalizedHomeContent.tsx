"use client";

import Link from "@/components/LocalizedLink";
import { useLang } from "@/components/LangProvider";
import SectionHeading from "@/components/SectionHeading";
import EditorialScene from "@/components/home/EditorialScene";
import { localizedField } from "@/lib/i18n";
import { money, stars } from "@/lib/ui";
import type { Course, Faq, StudentWork, Testimonial, TopStudent } from "@/lib/types";

const pad = (value: number) => String(value).padStart(2, "0");

// Gallery subjects. Each has its own artwork image so every card shows a picture,
// even when fewer than five courses have cover images.
const STUDY_SUBJECTS = [
  { glyph: "ح", title: "حرف الحاء — تجربة لونية", image: "/demo/gallery-1.jpg" },
  { glyph: "ر", title: "الحروفية في الميدان", image: "/demo/gallery-2.jpg" },
  { glyph: "ع", title: "لوحة «راق»", image: "/demo/gallery-3.jpg" },
  { glyph: "ب", title: "تكوين حرّ بالرشّ", image: "/demo/gallery-4.jpg" },
  { glyph: "م", title: "علامة ملوكي", image: "/demo/gallery-5.jpg" },
];

const JOURNEY_STAGES = [
  { title: "الأسس", desc: "بناء العلاقة مع القلم والخط: الأدوات، الوضعية، وتمارين أولى." },
  { title: "بناء الحروف", desc: "تفكيك بنية الحرف وفهم النسب والفراغ قبل التركيب." },
  { title: "التكوين والأسلوب", desc: "جمع الحروف في جمل متوازنة وتطوير لغة بصرية خاصة." },
  { title: "التقنيات المتقدمة", desc: "طبقات، لون، نسيج، وتجارب رقمية أوسع." },
  { title: "المشروع الإبداعي النهائي", desc: "إنجاز عمل شخصي متكامل جاهز للعرض." },
];

const PROCESS_STAGES = [
  { glyph: "ح", title: "الفكرة", desc: "سؤال أو شعور يبحث عن شكل." },
  { glyph: "ح", title: "المسودة", desc: "خطوط سريعة لاختبار الاتجاه والتكوين." },
  { glyph: "ح", title: "البناء", desc: "ضبط النسب والفراغ وبناء الحروف." },
  { glyph: "ح", title: "التنقيح", desc: "لون، ملمس، وتفاصيل تصقل العمل." },
  { glyph: "ح", title: "العمل النهائي", desc: "قطعة مكتملة تحمل بصمة صاحبها." },
];

const SAMPLE_FAQS = [
  { q: "كيف أسجّل في كورس؟", a: "أنشئ حساباً، ثم اختر الكورس واضغط «اشترك الآن» وأكمل الدفع. يظهر الكورس في «كورساتي» فوراً." },
  { q: "هل الوصول إلى الكورس دائم؟", a: "نعم، تدفع مرة واحدة وتحصل على وصول دائم إلى كل مستويات الكورس." },
  { q: "كيف تُفتح المستويات؟", a: "المستويات متسلسلة: يُفتح المستوى التالي بعد إكمال السابق 100% (ما لم يمنحك الأستاذ استثناءً)." },
  { q: "هل يمكن تحميل الفيديوهات؟", a: "لا، جميع الفيديوهات مشفّرة ومحمية بعلامة مائية لكل مشاهد، والتحميل وإعادة النشر ممنوعان." },
  { q: "كيف أحصل على فيد باك أو دعم؟", a: "تواصل معنا عبر واتساب، أو احجز استشارة خاصة من صفحة «دروس خاصة»." },
];

function ChapterRow({ no, total, tag }: { no: string; total: string; tag: string }) {
  return (
    <div className="ed-chapter-row">
      <span className="chapter" dir="ltr">
        <span className="chapter-no">{no}</span>
        <span aria-hidden="true">/</span>
        <span className="chapter-total">{total}</span>
      </span>
      <span className="chapter-tag">{tag}</span>
    </div>
  );
}

export default function LocalizedHomeContent({
  courses,
  levels,
  testimonials,
  works,
  faqs,
}: {
  courses: Course[];
  levels: { id: string; course_id: string; title_ar?: string | null; title_en?: string | null; title_zh?: string | null; sort?: number }[];
  testimonials: Testimonial[];
  works: StudentWork[];
  faqs: Faq[];
  topStudents: TopStudent[];
}) {
  const { lang, tr } = useLang();
  const published = courses.filter((course) => course.kind === "main");
  const totalLevels = levels.filter((level) => published.some((course) => course.id === level.course_id)).length;
  const singleCourse = published.length === 1 ? published[0] : null;
  const introCover = published.find((course) => course.cover_url)?.cover_url || null;

  const reviews = testimonials.map((review) => ({
    id: review.id,
    name: review.student_name,
    body: localizedField(lang, { ar: review.body_ar, en: review.body_en }),
    rating: review.rating,
  }));
  const questions = faqs.length > 0
    ? faqs.map((faq) => ({
        id: faq.id,
        q: localizedField(lang, { ar: faq.question_ar, en: faq.question_en }),
        a: localizedField(lang, { ar: faq.answer_ar, en: faq.answer_en }),
      }))
    : SAMPLE_FAQS.map((faq, index) => ({ id: `sample-${index}`, q: tr(faq.q), a: tr(faq.a) }));

  const galleryItems = STUDY_SUBJECTS.map((subject, index) => ({
    key: `study-${index}`,
    image: subject.image,
    alt: tr(subject.title),
    title: subject.title,
    note: "أعمال الاستوديو",
    glyph: subject.glyph,
  }));

  const hasWorks = works.length > 0;
  const hasReviews = reviews.length > 0;

  let cursor = 2;
  const chapter = {
    philosophy: pad(cursor++),
    gallery: pad(cursor++),
    journey: pad(cursor++),
    process: pad(cursor++),
    instructor: pad(cursor++),
    showcase: hasWorks ? pad(cursor++) : null,
    reviews: hasReviews ? pad(cursor++) : null,
    enroll: pad(cursor++),
  };
  const totalScenes = pad(cursor - 1);

  return (
    <>
      {/* 02 — Philosophy */}
      <EditorialScene id="about" tone="ivory" labelledBy="ed-philosophy-title">
        <div className="container ed-fill ed-philosophy">
          <ChapterRow no={chapter.philosophy} total={totalScenes} tag="MALOOKY / PHILOSOPHY" />
          <div className="ed-philosophy-grid">
            <div className="ed-philosophy-copy">
              <span className="eyebrow">{tr("الفلسفة")}</span>
              <h2 className="ed-display" id="ed-philosophy-title">
                <span className="ed-line"><span>{tr("لكل حرف")}</span></span>
                <span className="ed-line"><span className="ed-accent">{tr("شخصية خاصة.")}</span></span>
              </h2>
              <p className="lead ed-reveal">
                {tr("في ملوكي نمزج أصالة الخط العربي بروح الكاليجرافيتي المعاصرة — من دراسة الحرف الأول حتى إنجاز عمل متكامل يحمل بصمتك.")}
              </p>
              <div className="ed-reveal">
                <Link className="link-arrow" href="/courses">
                  {tr("استعرض المنهج")} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>
            <figure className="ed-philosophy-art ed-art">
              {introCover ? (
                <div className="ed-art-fill">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={introCover} alt={tr("غلاف الكورس")} loading="lazy" />
                </div>
              ) : (
                <div className="ed-art-fill placeholder-art" aria-hidden="true"><span>ك</span></div>
              )}
              <figcaption className="ed-art-caption">
                <span>{introCover ? tr("غلاف الكورس") : tr("نموذج بصري")}</span>
                <span>LETTER / FORM</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </EditorialScene>

      {/* 03 — Gallery */}
      <EditorialScene id="works" tone="white" labelledBy="ed-gallery-title">
        <div className="container ed-fill ed-gallery">
          <ChapterRow no={chapter.gallery} total={totalScenes} tag="MALOOKY / GALLERY" />
          <div className="ed-scene-head ed-gallery-head">
            <div>
              <span className="eyebrow ed-reveal">{tr("المعرض")}</span>
              <h2 className="section-title" id="ed-gallery-title">
                <span className="ed-line"><span>{tr("عالم الحروف الرقمية")}</span></span>
              </h2>
            </div>
            <p className="section-sub ed-reveal">{tr("لوحات وتجارب بصرية تستكشف حدود الحرف العربي.")}</p>
          </div>
          <div className="ed-gallery-grid">
            {galleryItems.map((item, index) => (
              <figure key={item.key} className={`ed-work ed-art ${index === 0 ? "ed-work--lead" : ""}`}>
                {item.image ? (
                  <div className="ed-art-fill">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image} alt={item.alt} loading={index === 0 ? "eager" : "lazy"} />
                  </div>
                ) : (
                  <div className="ed-art-fill placeholder-art" aria-hidden="true"><span>{item.glyph}</span></div>
                )}
                <figcaption>
                  <span className="ed-work-title">{tr(item.title)}</span>
                  <span className="ed-work-note">{tr(item.note)}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </EditorialScene>

      {/* 04 — Learning journey */}
      <EditorialScene id="curriculum" tone="ivory" labelledBy="ed-journey-title">
        <div className="container ed-fill ed-journey">
          <ChapterRow no={chapter.journey} total={totalScenes} tag="MALOOKY / CURRICULUM" />
          <div className="ed-journey-layout">
            <div className="ed-journey-intro">
              <span className="eyebrow">{tr("المسار التعليمي")}</span>
              <h2 className="ed-display" id="ed-journey-title">
                <span className="ed-line"><span>{tr("من الفضول")}</span></span>
                <span className="ed-line"><span className="ed-accent">{tr("إلى الحرفة.")}</span></span>
              </h2>
              <p className="section-sub ed-reveal">{tr("خمس محطات متصلة، كل محطة تبني على ما قبلها.")}</p>
              <div className="ed-journey-stats ed-reveal">
                <div>
                  <strong dir="ltr">{pad(published.length)}</strong>
                  <span>{tr("كورسات")}</span>
                </div>
                <div>
                  <strong dir="ltr">{pad(totalLevels)}</strong>
                  <span>{tr("مستويات")}</span>
                </div>
              </div>
              <div className="ed-reveal">
                <Link className="link-arrow" href="/courses">
                  {tr("استعرض المنهج")} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>
            <ol className="ed-chapters">
              {JOURNEY_STAGES.map((stage, index) => (
                <li className="ed-chapter-item ed-reveal" key={stage.title}>
                  <span className="ed-chapter-no" dir="ltr">{pad(index + 1)}</span>
                  <div>
                    <h3>{tr(stage.title)}</h3>
                    <p>{tr(stage.desc)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </EditorialScene>

      {/* 05 — Creative process */}
      <EditorialScene id="process" tone="stone" labelledBy="ed-process-title">
        <div className="container ed-fill ed-process">
          <ChapterRow no={chapter.process} total={totalScenes} tag="MALOOKY / PROCESS" />
          <div className="ed-scene-head">
            <div>
              <span className="eyebrow ed-reveal">{tr("الطريقة")}</span>
              <h2 className="section-title" id="ed-process-title">
                <span className="ed-line"><span>{tr("من الفكرة إلى العمل")}</span></span>
              </h2>
            </div>
            <p className="section-sub ed-reveal">{tr("خمس مراحل يمر بها العمل قبل أن يصبح لوحة.")}</p>
          </div>
          <div className="ed-process-grid">
            {PROCESS_STAGES.map((stage, index) => {
              return (
                <article className="ed-step ed-reveal" data-stage={index + 1} key={stage.title}>
                  <div className="ed-step-visual ed-art">
                    <div className="ed-art-fill ed-step-photo">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/demo/process-${index + 1}.jpg`} alt={tr(stage.title)} loading="lazy" />
                    </div>
                    <span className="ed-step-tag">{tr(stage.title)}</span>
                  </div>
                  <span className="ed-step-no" dir="ltr">{pad(index + 1)}</span>
                  <h3>{tr(stage.title)}</h3>
                  <p>{tr(stage.desc)}</p>
                </article>
              );
            })}
          </div>
        </div>
      </EditorialScene>

      {/* 06 — Instructor */}
      <EditorialScene id="instructor" tone="charcoal" labelledBy="ed-instructor-title">
        <div className="container ed-fill ed-instructor">
          <ChapterRow no={chapter.instructor} total={totalScenes} tag="MALOOKY / INSTRUCTOR" />
          <div className="ed-instructor-grid">
            <div className="ed-instructor-copy">
              <span className="eyebrow">{tr("الأستاذ")}</span>
              <h2 className="section-title" id="ed-instructor-title">
                <span className="ed-line"><span>{tr("التدريس من")}</span></span>
                <span className="ed-line"><span>{tr("قلب المعمل.")}</span></span>
              </h2>
              <p className="lead ed-reveal">
                {tr("يرافق الأستاذ كل طالب خطوة بخطوة: تصحيح بنية الحرف، مراجعة الأعمال، وتشجيع التجربة. المنهج مبني على التطبيق العملي والملاحظة المباشرة، وتتاح استشارات فردية لمن يريد تعميق ممارسته.")}
              </p>
              <div className="ed-instructor-points ed-reveal">
                <span>{tr("تصحيح بنية الحرف")}</span>
                <span>{tr("مراجعة الأعمال")}</span>
                <span>{tr("تشجيع التجربة")}</span>
              </div>
              <div className="ed-reveal">
                <Link className="link-arrow" href="/consult">
                  {tr("احجز استشارة")} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>
            <figure className="ed-instructor-art ed-art">
              {introCover ? (
                <div className="ed-art-fill">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={introCover} alt={tr("أعمال الأستاذ")} loading="lazy" />
                </div>
              ) : (
                <div className="ed-art-fill placeholder-art" aria-hidden="true"><span>م</span></div>
              )}
              <figcaption className="ed-art-caption">
                <span>{introCover ? tr("أعمال الأستاذ") : tr("نموذج بصري")}</span>
                <span>STUDIO NOTES</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </EditorialScene>

      {/* 07 — Student showcase (approved work only) */}
      {hasWorks && chapter.showcase && (
        <EditorialScene id="showcase" tone="white" labelledBy="ed-showcase-title">
          <div className="container ed-fill ed-showcase">
            <ChapterRow no={chapter.showcase} total={totalScenes} tag="MALOOKY / STUDENTS" />
            <div className="ed-scene-head">
              <div>
                <span className="eyebrow ed-reveal">{tr("أعمال الطلاب")}</span>
                <h2 className="section-title" id="ed-showcase-title">
                  <span className="ed-line"><span>{tr("تعلّم يتحوّل إلى أعمال")}</span></span>
                </h2>
              </div>
              <p className="section-sub ed-reveal">{tr("أعمال حقيقية من طلاب ملوكي.")}</p>
            </div>
            <div className={`ed-showcase-grid ed-showcase-grid--${Math.min(works.length, 3)}`}>
              {works.slice(0, 3).map((work) => {
                const caption = localizedField(lang, { ar: work.caption_ar, en: work.caption_en });
                return (
                  <figure key={work.id} className="ed-work ed-work--showcase ed-art">
                    <div className="ed-art-fill">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={work.image_url} alt={caption || work.student_name} loading="lazy" />
                    </div>
                    <figcaption>
                      <span className="ed-work-title">{work.student_name}</span>
                      {caption && <span className="ed-work-note">{caption}</span>}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          </div>
        </EditorialScene>
      )}

      {/* 08 — Reviews (approved reviews only) */}
      {hasReviews && chapter.reviews && (
        <EditorialScene id="reviews" tone="stone" labelledBy="ed-reviews-title">
          <div className="container ed-fill ed-reviews">
            <ChapterRow no={chapter.reviews} total={totalScenes} tag="MALOOKY / VOICES" />
            <div className={`ed-reviews-layout ${reviews.length === 1 ? "ed-reviews-layout--single" : ""}`}>
              <div>
                <span className="eyebrow ed-reveal">{tr("آراء الطلاب")}</span>
                <h2 className="section-title" id="ed-reviews-title">
                  <span className="ed-line"><span>{tr("كلمات من الاستوديو")}</span></span>
                </h2>
                <figure className="ed-review-feature ed-reveal">
                  <div className="hud" style={{ color: "var(--scene-accent)", letterSpacing: ".1em" }}>{stars(reviews[0].rating)}</div>
                  <blockquote className="quote">“{reviews[0].body}”</blockquote>
                  <figcaption className="hud">— {reviews[0].name}</figcaption>
                </figure>
              </div>
              {reviews.length > 1 ? (
                <div className="ed-reviews-side">
                  {reviews.slice(1, 3).map((review) => (
                    <figure key={review.id} className="ed-review-side ed-reveal">
                      <div className="hud" style={{ color: "var(--scene-accent)", letterSpacing: ".1em" }}>{stars(review.rating)}</div>
                      <blockquote>“{review.body}”</blockquote>
                      <figcaption className="hud">— {review.name}</figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="ed-reviews-mark" aria-hidden="true">”</div>
              )}
            </div>
          </div>
        </EditorialScene>
      )}

      {/* 09 — Enrollment */}
      <EditorialScene id="enroll" tone="ink" labelledBy="ed-enroll-title">
        <div className="container ed-fill ed-enroll">
          <span className="ed-ghost" aria-hidden="true">م</span>
          <ChapterRow no={chapter.enroll} total={totalScenes} tag="MALOOKY / ENROLL" />
          <div className="ed-enroll-layout">
            <div className="ed-enroll-copy">
              <span className="eyebrow">{tr("الالتحاق")}</span>
              <h2 className="ed-display" id="ed-enroll-title">
                <span className="ed-line"><span>{tr("رحلتك الإبداعية")}</span></span>
                <span className="ed-line"><span className="ed-accent">{tr("تبدأ بحرف واحد.")}</span></span>
              </h2>
              <p className="lead ed-reveal">
                {tr("دفعة واحدة ووصول دائم إلى جميع المستويات، مع فيديوهات محمية وفيد باك من الأستاذ.")}
              </p>
              <ul className="pricing-points ed-reveal">
                <li>{tr("وصول دائم إلى جميع مستويات الكورس")}</li>
                <li>{tr("مستويات متسلسلة تُفتح بالتقدّم")}</li>
                <li>{tr("فيديوهات مشفّرة ومحمية بعلامة مائية")}</li>
                <li>{tr("فيد باك مباشر من الأستاذ")}</li>
              </ul>
            </div>
            <div className="ed-enroll-card ed-reveal">
              {singleCourse ? (
                <>
                  <span className="hud">{localizedField(lang, { ar: singleCourse.title_ar, en: singleCourse.title_en, zh: singleCourse.title_zh })}</span>
                  <span className="price-figure">
                    {singleCourse.is_free ? tr("مجاني") : singleCourse.price_cents != null ? money(singleCourse.price_cents) : "—"}
                  </span>
                  <Link className="btn btn-lg ed-cta-light" href={`/courses/${singleCourse.slug}`}>
                    {tr("اشترك الآن")} <span aria-hidden="true">↗</span>
                  </Link>
                  <Link className="link-arrow" href="/courses">{tr("تصفح الكورسات")}</Link>
                  <Link className="link-arrow" href="/consult">{tr("احجز استشارة")}</Link>
                </>
              ) : (
                <>
                  <span className="price-figure">{tr("اختر كورسك")}</span>
                  <Link className="btn btn-lg ed-cta-light" href="/courses">
                    {tr("تصفح الكورسات")} <span aria-hidden="true">↗</span>
                  </Link>
                  <Link className="link-arrow" href="/consult">{tr("احجز استشارة")}</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </EditorialScene>

      {/* FAQ and support stay in normal flow after the editorial journey. */}
      <div className="ed-after">
        <section id="faq" className="section section-stone">
          <div className="container">
            <SectionHeading kicker={tr("مساعدة")} title={tr("الأسئلة الأكثر شيوعاً")} />
            <div style={{ maxWidth: 860 }}>
              {questions.map((faq) => (
                <details className="faq-row" key={faq.id}>
                  <summary>{faq.q}</summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="section-tight">
          <div className="container">
            <div style={{ borderTop: "1px solid var(--line-strong)", borderBottom: "1px solid var(--line-strong)", padding: "clamp(28px, 4vw, 48px) 0", display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", alignItems: "center" }}>
              <div>
                <span className="eyebrow">{tr("ادعم استمرار المحتوى")}</span>
                <h3 className="section-title" style={{ fontSize: "clamp(26px, 3vw, 38px)", marginTop: 10 }}>{tr("ادعم استمرار المحتوى")}</h3>
                <p className="section-sub" style={{ marginTop: 10 }}>{tr("تبرعك يساعدنا على إنتاج محتوى تعليمي مجاني بجودة عالية للجميع.")}</p>
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-start", flexWrap: "wrap" }}>
                <Link className="btn btn-accent" href="/donate">{tr("تبرع الآن")}</Link>
                <Link className="btn btn-outline" href="/courses">{tr("تصفح الكورسات")}</Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
