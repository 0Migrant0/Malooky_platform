import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import type { Course } from "@/lib/types";
import { hasCourseRow, type AccessRow } from "@/lib/access";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";
import LocalizedCourseCard from "@/components/LocalizedCourseCard";
import LocalizedPageSection from "@/components/LocalizedPageSection";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const session = await loadPageData("courses-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;

  const result = await loadPageData("courses", async () => {
    const db = supabaseAdmin();
    const accessQuery = me
      ? db.from("access").select("course_id,level_id,source").eq("user_id", me.id)
      : Promise.resolve({ data: [] as AccessRow[], error: null });
    const [coursesRes, levelsRes, accessRes] = await loadRequiredPageQueries(() => Promise.all([
      db.from("courses").select("*").eq("is_published", true).eq("kind", "main").order("sort"),
      db.from("levels").select("id,course_id").order("sort"),
      accessQuery,
    ]));
    return {
      courses: (coursesRes.data || []) as Course[],
      levels: (levelsRes.data || []) as { id: string; course_id: string }[],
      access: (accessRes.data || []) as AccessRow[],
    };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;
  const { courses, levels, access } = result.data;

  return (
    <div className="courses-page">
      <div className="container">
        <LocalizedPageSection kind="courses-heading" courseCount={courses.length} levelsCount={levels.length} />
      </div>
      <div className="container">
        {courses.length === 0 ? <LocalizedPageSection kind="no-courses" /> : <div className="courses-grid">{courses.map((course) => <LocalizedCourseCard key={course.id} course={course} levelsCount={levels.filter((level) => level.course_id === course.id).length} enrolled={hasCourseRow(course.id, access)} />)}</div>}
      </div>
    </div>
  );
}
