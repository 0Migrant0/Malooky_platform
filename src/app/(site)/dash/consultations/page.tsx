import { redirect } from "next/navigation";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import ConsultationManager from "@/components/ConsultationManager";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";
import { expirePendingBookings } from "@/lib/booking-expiry";
import { requestLang } from "@/lib/request-locale";
import { localizedPath } from "@/lib/locale-path";

export const dynamic = "force-dynamic";

export default async function ConsultationsAdminPage() {
  const session = await loadPageData("consult-admin-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;
  const lang = await requestLang();
  if (!me) redirect(`/api/auth/refresh?next=${localizedPath(lang, "/dash/consultations")}`);
  if (me.role !== "admin") redirect(localizedPath(lang, "/my"));

  const result = await loadPageData("consult-admin", async () => {
    const db = supabaseAdmin();
    await expirePendingBookings(db);
    const [types, slots, bookings, requests] = await loadRequiredPageQueries(() => Promise.all([
      db.from("consultation_types").select("*").order("sort"),
      db.from("consultation_slots").select("*").order("starts_at"),
      db.from("consultation_bookings").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("consult_requests").select("*").order("created_at", { ascending: false }).limit(100),
    ]));
    const allBookings = (bookings.data || []) as Array<Record<string, unknown>>;
    return {
      types: types.data || [],
      slots: slots.data || [],
      // An approved booking is done: it leaves the list and stays out of the way.
      bookings: allBookings.filter((booking) => booking.status !== "confirmed"),
      requests: requests.data || [],
    };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;

  return <ConsultationManager data={result.data} />;
}
