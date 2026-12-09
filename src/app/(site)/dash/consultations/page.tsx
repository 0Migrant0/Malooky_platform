import { redirect } from "next/navigation";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import ConsultationManager from "@/components/ConsultationManager";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "الاستشارات" };

export default async function ConsultationsAdminPage() {
  const session = await loadPageData("consult-admin-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;
  if (!me) redirect("/api/auth/refresh?next=/dash/consultations");
  if (me.role !== "admin") redirect("/my");

  const result = await loadPageData("consult-admin", async () => {
    const db = supabaseAdmin();
    const [types, slots, bookings, requests] = await loadRequiredPageQueries(() => Promise.all([
      db.from("consultation_types").select("*").order("sort"),
      db.from("consultation_slots").select("*").order("starts_at"),
      db.from("consultation_bookings").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("consult_requests").select("*").order("created_at", { ascending: false }).limit(100),
    ]));
    return {
      types: types.data || [],
      slots: slots.data || [],
      bookings: bookings.data || [],
      requests: requests.data || [],
    };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;

  return <ConsultationManager data={result.data} />;
}
