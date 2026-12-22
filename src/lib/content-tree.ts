import type { Lesson, SubsectionKey } from "./types";
import type { VideoLang } from "./i18n";

export const SUBSECTION_ORDER: SubsectionKey[] = ["exercises", "writing", "mistakes", "feedback", "faq"];

export type LessonContentState = {
  hasAr: boolean;
  hasEn: boolean;
  hasZh: boolean;
  /** A video lesson is upcoming until any language is uploaded; text/drive lessons are authored content. */
  upcoming: boolean;
};

type VideoRef = { lesson_id: string; lang: VideoLang };

export function lessonContentState(
  lesson: Pick<Lesson, "kind">,
  videos: VideoRef[],
): LessonContentState {
  const hasAr = videos.some((video) => video.lang === "ar");
  const hasEn = videos.some((video) => video.lang === "en");
  const hasZh = videos.some((video) => video.lang === "zh");
  const upcoming = lesson.kind === "video" && !hasAr && !hasEn && !hasZh;
  return { hasAr, hasEn, hasZh, upcoming };
}

/** Lessons that still need a video in the chosen language; the upload picker uses this. */
export function lessonsMissingLang(lessons: Lesson[], videos: VideoRef[], lang: VideoLang): Lesson[] {
  const have = new Set(videos.filter((video) => video.lang === lang).map((video) => video.lesson_id));
  return lessons.filter((lesson) => lesson.kind === "video" && !have.has(lesson.id));
}

export function nextSort(rows: Array<{ sort: number }>): number {
  return rows.reduce((max, row) => Math.max(max, row.sort), 0) + 1;
}
