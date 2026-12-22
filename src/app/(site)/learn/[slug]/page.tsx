import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import type { Access, Course, Lesson, Level, Progress } from "@/lib/types";
import { lessonsOfLevel, levelUnlocked } from "@/lib/access";
import LocalizedLearnClient from "@/components/LocalizedLearnClient";
import LocalizedLearnMessage from "@/components/LocalizedLearnMessage";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData, requirePageQuery } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";
import { decodeSlug } from "@/lib/ui";
import { requestLang } from "@/lib/request-locale";
import { localizedPath } from "@/lib/locale-path";
import { buildPageMetadata, notFoundMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await requestLang();
  const path = `/learn/${slug}`;
  try {
    const result = await supabaseAdmin()
      .from("courses")
      .select("slug")
      .eq("slug", decodeSlug(slug))
      .eq("is_published", true)
      .maybeSingle();
    if (!result.error && !result.data) {
      return notFoundMetadata(lang);
    }
  } catch {
    // Use the generic learn page metadata if the lookup fails.
  }
  return buildPageMetadata({ lang, path });
}

export default async function LearnPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ level?: string; lesson?: string }>;
}) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  const sp = await searchParams;
  const session = await loadPageData("learning-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;
  if (!me) redirect(localizedPath(await requestLang(), "/login"));

  const result = await loadPageData("learning", async () => {
    const db = supabaseAdmin();
    const courseRes = await db.from("courses").select("*").eq("slug", slug).maybeSingle();
    requirePageQuery(courseRes);
    const course = courseRes.data as Course | null;
    if (!course || !course.is_published) return null;

    const [levelsRes, lessonsRes, videosRes, accessRes, progressRes] = await loadRequiredPageQueries(() => Promise.all([
      db.from("levels").select("*").eq("course_id", course.id).order("sort"),
      db.from("lessons").select("*").order("sort"),
      db.from("lesson_videos").select("lesson_id,lang"),
      db.from("access").select("course_id,level_id,source").eq("user_id", me.id),
      db.from("progress").select("lesson_id,completed").eq("user_id", me.id),
    ]));
    const levels = (levelsRes.data || []) as Level[];
    const allLessons = (lessonsRes.data || []) as Lesson[];
    const videoRows = (videosRes.data || []) as Array<{ lesson_id: string }>;
    // Upcoming lessons (video lessons with no upload yet) are not watchable, so the
    // learning room only receives lessons that actually have content.
    const availableLessons = allLessons.filter((lesson) => lesson.kind !== "video" || videoRows.some((video) => video.lesson_id === lesson.id));
    const upcomingLessons = allLessons.filter((lesson) => lesson.kind === "video" && levels.some((level) => level.id === lesson.level_id) && !videoRows.some((video) => video.lesson_id === lesson.id));
    return {
      course,
      levels,
      lessons: availableLessons.filter((lesson) => levels.some((level) => level.id === lesson.level_id)),
      upcoming: upcomingLessons.map((lesson) => ({ id: lesson.id, level_id: lesson.level_id, subsection: lesson.subsection, title_ar: lesson.title_ar, title_en: lesson.title_en, title_zh: lesson.title_zh })),
      access: (accessRes.data || []) as Access[],
      progress: (progressRes.data || []) as Progress[],
    };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;
  if (!result.data) notFound();
  const { course: c, levels, lessons, upcoming, access, progress } = result.data;

  // المستوى الابتدائي: من الرابط أو أول مستوى مفتوح
  let level = levels.find((lv) => lv.id === sp.level) || null;
  if (!level) {
    level =
      levels.find((lv, i) => levelUnlocked(levels, i, access, progress, lessons)) || levels[0] || null;
  }
  const levelLessons = level ? lessonsOfLevel(level.id, lessons) : [];
  const lesson = levelLessons.find((l) => l.id === sp.lesson) || levelLessons[0] || null;

  if (!level || !lesson) {
    return <LocalizedLearnMessage kind="empty" slug={slug} />;
  }

  const unlocked = levelUnlocked(levels, levels.indexOf(level), access, progress, lessons);
  if (!unlocked) {
    return <LocalizedLearnMessage kind="locked" slug={slug} />;
  }

  return (
    <LocalizedLearnClient
      course={c}
      slug={slug}
      levels={JSON.parse(JSON.stringify(levels))}
      lessons={JSON.parse(JSON.stringify(lessons))}
      upcoming={upcoming}
      access={access}
      progress={progress}
      currentLevelId={level.id}
      currentLessonId={lesson.id}
      user={{ id: me.id, email: me.email, name: me.email.split("@")[0] }}
    />
  );
}
