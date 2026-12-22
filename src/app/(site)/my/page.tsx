import { redirect } from "next/navigation";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import type { Access, ConsultationBooking, ConsultationSlot, ConsultationType, Course, Lesson, Level, ManualOrder, Package, Progress } from "@/lib/types";
import LocalizedMyCourses from "@/components/LocalizedMyCourses";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";
import { expirePendingBookings } from "@/lib/booking-expiry";
import { requestLang } from "@/lib/request-locale";
import { localizedPath } from "@/lib/locale-path";

export const dynamic = "force-dynamic";

export default async function MyCoursesPage() {
  const session = await loadPageData("my-courses-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;
  if (!me) redirect(localizedPath(await requestLang(), "/login"));

  const result = await loadPageData("my-courses", async () => {
    const db = supabaseAdmin();
    await expirePendingBookings(db);
    const responses = await loadRequiredPageQueries(() => Promise.all([
      db.from("access").select("course_id,level_id,source").eq("user_id", me.id),
      db.from("courses").select("*").eq("is_published", true).order("sort"),
      db.from("levels").select("*").order("sort"),
      db.from("lessons").select("id,level_id,kind").order("sort"),
      db.from("progress").select("lesson_id,completed").eq("user_id", me.id),
    ]));
    const [accessRes, coursesRes, levelsRes, lessonsRes, progressRes] = responses;
    const [ordersRes, bookingsRes, slotsRes, typesRes, packagesRes] = await loadRequiredPageQueries(() => Promise.all([
      db.from("manual_orders").select("id,amount,list_amount,discount_cents,coupon_code,status,note,course_id,package_id,level_id,created_at").eq("user_id", me.id).order("created_at", { ascending: false }).limit(20),
      db.from("consultation_bookings").select("id,slot_id,type_id,list_amount_cents,discount_cents,amount_cents,coupon_code,status,created_at").eq("user_id", me.id).order("created_at", { ascending: false }).limit(20),
      db.from("consultation_slots").select("id,starts_at,type_id,status"),
      db.from("consultation_types").select("id,title_ar,title_en,duration_minutes"),
      db.from("packages").select("id,title_ar,title_en"),
    ]));
    return {
      access: (accessRes.data || []) as Access[],
      courses: (coursesRes.data || []) as Course[],
      levels: (levelsRes.data || []) as Level[],
      lessons: (lessonsRes.data || []) as Lesson[],
      progress: (progressRes.data || []) as Progress[],
      orders: (ordersRes.data || []) as ManualOrder[],
      bookings: (bookingsRes.data || []) as ConsultationBooking[],
      slots: (slotsRes.data || []) as ConsultationSlot[],
      types: (typesRes.data || []) as ConsultationType[],
      packages: (packagesRes.data || []) as Package[],
    };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;
  const { access, courses, levels, lessons, progress, orders, bookings, slots, types, packages } = result.data;

  const myCourseIds = new Set<string>();
  for (const a of access) {
    if (a.course_id) myCourseIds.add(a.course_id);
    if (a.level_id) {
      const lv = levels.find((l) => l.id === a.level_id);
      if (lv) myCourseIds.add(lv.course_id);
    }
  }
  const myCourses = courses.filter((c) => myCourseIds.has(c.id));

  return (
    <LocalizedMyCourses
      courses={myCourses}
      levels={levels}
      lessons={lessons}
      access={access}
      progress={progress}
      orders={orders}
      bookings={bookings}
      slots={slots}
      types={types}
      packages={packages}
    />
  );
}
