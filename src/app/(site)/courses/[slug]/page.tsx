import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import type { PublicCourse, PublicCourseLevel, PublicCourseLesson } from "@/lib/types";
import { hasCourseRow, type AccessRow } from "@/lib/access";
import LocalizedCourseDetail from "@/components/LocalizedCourseDetail";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData, requirePageQuery } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";
import { decodeSlug } from "@/lib/ui";
import { stripeTestMode } from "@/lib/stripe";
import { localizedField } from "@/lib/i18n";
import { requestLang } from "@/lib/request-locale";
import { buildPageMetadata, notFoundMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await requestLang();
  const path = `/courses/${slug}`;
  try {
    const result = await supabaseAdmin()
      .from("courses")
      .select("title_ar,title_en,title_zh,subtitle_ar,subtitle_en,subtitle_zh")
      .eq("slug", decodeSlug(slug))
      .eq("is_published", true)
      .maybeSingle();
    const course = result.data as { title_ar?: string | null; title_en?: string | null; title_zh?: string | null; subtitle_ar?: string | null; subtitle_en?: string | null; subtitle_zh?: string | null } | null;
    if (!result.error && !course) {
      return notFoundMetadata(lang);
    }
    if (course) {
      const title = localizedField(lang, { ar: course.title_ar, en: course.title_en, zh: course.title_zh });
      const description = localizedField(lang, { ar: course.subtitle_ar, en: course.subtitle_en, zh: course.subtitle_zh });
      return buildPageMetadata({ lang, path, title: title || undefined, description: description || undefined });
    }
  } catch {
    // Fall back to the localized generic course metadata.
  }
  return buildPageMetadata({ lang, path });
}


export default async function CourseDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await loadPageData("course-detail-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;

  const result = await loadPageData("course-detail", async () => {
    const db = supabaseAdmin();
    const courseRes = await db.from("courses").select("id,slug,title_ar,title_en,title_zh,subtitle_ar,subtitle_en,subtitle_zh,price_cents,is_free").eq("slug", decodeSlug(slug)).eq("is_published", true).maybeSingle();
    requirePageQuery(courseRes);
    const course = courseRes.data as PublicCourse | null;
    if (!course) return null;

    const accessQuery = me
      ? db.from("access").select("course_id,level_id,source").eq("user_id", me.id)
      : Promise.resolve({ data: [] as AccessRow[], error: null });
    const [levelsRes, accessRes] = await loadRequiredPageQueries(() => Promise.all([
      db.from("levels").select("id,course_id,title_ar,title_en,title_zh,description_ar,description_en,description_zh,sort,is_free,price_cents").eq("course_id", course.id).order("sort"),
      accessQuery,
    ]));
    const access = (accessRes.data || []) as AccessRow[];
    const levels: PublicCourseLevel[] = ((levelsRes.data || []) as PublicCourseLevel[]).map((level) => ({
      id: level.id,
      course_id: level.course_id,
      title_ar: level.title_ar,
      title_en: level.title_en,
      title_zh: level.title_zh,
      description_ar: level.description_ar,
      description_en: level.description_en,
      description_zh: level.description_zh,
      sort: level.sort,
      is_free: level.is_free,
      price_cents: level.price_cents,
    }));
    let courseLessons: PublicCourseLesson[] = [];
    let videos: Array<{ lesson_id: string; lang: "ar" | "en" | "zh" }> = [];
    if (levels.length) {
      const [lessonsRes] = await loadRequiredPageQueries(() => Promise.all([
        db.from("lessons").select("id,level_id,subsection,title_ar,title_en,title_zh,is_free_preview,kind").in("level_id", levels.map((level) => level.id)).order("sort"),
      ]));
      courseLessons = ((lessonsRes.data || []) as PublicCourseLesson[]).map((lesson) => ({
        id: lesson.id,
        level_id: lesson.level_id,
        subsection: lesson.subsection,
        title_ar: lesson.title_ar,
        title_en: lesson.title_en,
        title_zh: lesson.title_zh,
        is_free_preview: lesson.is_free_preview,
        kind: lesson.kind,
      }) as PublicCourseLesson);
      if (courseLessons.length) {
        const [videosRes] = await loadRequiredPageQueries(() => Promise.all([
          db.from("lesson_videos").select("lesson_id,lang").in("lesson_id", courseLessons.map((lesson) => lesson.id)),
        ]));
        videos = ((videosRes.data || []) as Array<{ lesson_id: string; lang: "ar" | "en" | "zh" }>);
      }
    }
    const methodsRes = await db.from("payment_methods").select("key,enabled");
    const methods = (methodsRes.data || []) as Array<{ key: string; enabled: boolean }>;
    const stripeEnabled = methods.some((method) => method.key === "stripe" && method.enabled);
    const manualEnabled = methods.length === 0 || methods.some((method) => method.key === "whatsapp_transfer" && method.enabled);
    return { course, levels, courseLessons, videos, stripeEnabled, manualEnabled, demoPayment: stripeEnabled && stripeTestMode(), enrolled: hasCourseRow(course.id, access) };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;
  if (!result.data) notFound();

  return (
    <LocalizedCourseDetail
      course={result.data.course}
      levels={result.data.levels}
      lessons={result.data.courseLessons}
      videos={result.data.videos}
      stripeEnabled={result.data.stripeEnabled}
      demoPayment={result.data.demoPayment}
      manualEnabled={result.data.manualEnabled}
      loggedIn={Boolean(me)}
      enrolled={result.data.enrolled}
    />
  );
}
