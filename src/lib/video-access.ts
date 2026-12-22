import type { DbClient } from "./d1/client";
import type { Access, Lesson, Level, Progress } from "./types";
import { lessonAccessible } from "./access";

/**
 * تحقق واحد من حق المشاهدة، مشترك بين تذكرة التشغيل ومسار بث الملف المرفوع.
 * نفس الترتيب السابق: الدرس ← المستوى ← الكورس المنشور ← الوصول/التقدّم.
 */
export type PlaybackAccess =
  | { ok: true; lesson: Lesson }
  | { ok: false; reason: "lesson" | "level" | "course" | "forbidden" | "unavailable" };

export async function checkLessonPlayback(
  db: DbClient,
  userId: string,
  lessonId: string,
): Promise<PlaybackAccess> {
  const lessonRes = await db
    .from("lessons")
    .select("id,level_id,is_free_preview,langs")
    .eq("id", lessonId)
    .maybeSingle();
  if (lessonRes.error) return { ok: false, reason: "unavailable" };
  const lesson = lessonRes.data as Lesson | null;
  if (!lesson) return { ok: false, reason: "lesson" };

  const levelRes = await db
    .from("levels")
    .select("id,course_id,relation,is_free,sort")
    .eq("id", lesson.level_id)
    .maybeSingle();
  if (levelRes.error) return { ok: false, reason: "unavailable" };
  const level = levelRes.data as Level | null;
  if (!level) return { ok: false, reason: "level" };

  const courseRes = await db
    .from("courses")
    .select("is_published")
    .eq("id", level.course_id)
    .maybeSingle();
  if (courseRes.error) return { ok: false, reason: "unavailable" };
  if (!(courseRes.data as { is_published?: boolean } | null)?.is_published) {
    return { ok: false, reason: "course" };
  }

  const [siblingsRes, accessRes] = await Promise.all([
    db.from("levels").select("id,course_id,relation,is_free,sort").eq("course_id", level.course_id).order("sort"),
    db.from("access").select("course_id,level_id,source").eq("user_id", userId),
  ]);
  if (siblingsRes.error || accessRes.error) return { ok: false, reason: "unavailable" };
  const levels = (siblingsRes.data || []) as Level[];
  const levelIds = levels.map((row) => row.id);

  const lessonsRes = levelIds.length
    ? await db.from("lessons").select("id,level_id,is_free_preview,sort").in("level_id", levelIds).order("sort")
    : { data: [], error: null };
  if (lessonsRes.error) return { ok: false, reason: "unavailable" };
  const lessonRows = (lessonsRes.data || []) as Lesson[];
  const lessonIds = lessonRows.map((row) => row.id);

  const progressRes = lessonIds.length
    ? await db.from("progress").select("lesson_id,completed").eq("user_id", userId).in("lesson_id", lessonIds)
    : { data: [], error: null };
  if (progressRes.error) return { ok: false, reason: "unavailable" };

  const granted = lessonAccessible(
    lesson,
    levels,
    (accessRes.data || []) as Access[],
    (progressRes.data || []) as Progress[],
    lessonRows,
  );
  if (!granted) return { ok: false, reason: "forbidden" };
  return { ok: true, lesson };
}
