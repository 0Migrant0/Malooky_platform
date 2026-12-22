import { redirect } from "next/navigation";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import ContentManager from "@/components/ContentManager";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";
import { requestLang } from "@/lib/request-locale";
import { localizedPath } from "@/lib/locale-path";

export const dynamic = "force-dynamic";

export default async function ContentAdminPage() {
  const session = await loadPageData("content-admin-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;
  const lang = await requestLang();
  if (!me) redirect(`/api/auth/refresh?next=${localizedPath(lang, "/dash/content")}`);
  if (me.role !== "admin") redirect(localizedPath(lang, "/my"));

  const result = await loadPageData("content-admin", async () => {
    const db = supabaseAdmin();
    const [courses, levels, lessons, videos] = await loadRequiredPageQueries(() => Promise.all([
      db.from("courses").select("*").order("sort"),
      db.from("levels").select("*").order("sort"),
      db.from("lessons").select("*").order("sort"),
      db.from("lesson_videos").select("id,lesson_id,lang,bunny_video_id"),
    ]));
    return {
      courses: courses.data || [],
      levels: levels.data || [],
      lessons: lessons.data || [],
      lessonVideos: videos.data || [],
    };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;

  return <ContentManager data={result.data} />;
}
