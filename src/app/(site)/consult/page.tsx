import { redirect } from "next/navigation";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import type { ConsultationSlot, ConsultationType } from "@/lib/types";
import ConsultBooking from "./ConsultBooking";
import LocalizedPageFailure from "@/components/LocalizedPageFailure";
import { loadPageData } from "@/lib/page-data";
import { loadRequiredPageQueries } from "@/lib/server-page-queries";
import { expirePendingBookings } from "@/lib/booking-expiry";
import { requestLang } from "@/lib/request-locale";
import { localizedPath } from "@/lib/locale-path";

export const dynamic = "force-dynamic";

export default async function ConsultPage() {
  const session = await loadPageData("consultation-session", () => getUserFromCookies({ throwOnError: true }));
  if (!session.ok) return <LocalizedPageFailure reason={session.reason} />;
  const me = session.data;
  if (!me) redirect(localizedPath(await requestLang(), "/login?next=/consult"));

  const result = await loadPageData("consultation", async () => {
    const db = supabaseAdmin();
    // An unconfirmed booking holds its slot for 3 hours; later it is gone from this list.
    await expirePendingBookings(db);
    const [typesRes, slotsRes] = await loadRequiredPageQueries(() => Promise.all([
      db.from("consultation_types").select("*").eq("is_active", true).order("sort"),
      db.from("consultation_slots").select("*").eq("status", "open").gt("starts_at", new Date().toISOString()).order("starts_at"),
    ]));
    const profile = await db.from("profiles").select("full_name,whatsapp,email").eq("id", me.id).maybeSingle();
    return {
      types: (typesRes.data || []) as ConsultationType[],
      slots: (slotsRes.data || []) as ConsultationSlot[],
      profile: profile.error ? null : (profile.data as { full_name?: string | null; whatsapp?: string | null; email?: string | null } | null),
    };
  });
  if (!result.ok) return <LocalizedPageFailure reason={result.reason} />;

  return (
    <ConsultBooking
      types={result.data.types}
      slots={result.data.slots}
      user={{
        name: result.data.profile?.full_name || "",
        email: result.data.profile?.email || me.email,
        whatsapp: result.data.profile?.whatsapp || "",
      }}
    />
  );
}
