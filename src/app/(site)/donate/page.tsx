import { supabaseAdmin } from "@/lib/supabase";
import { stripeTestMode } from "@/lib/stripe";
import DonateForm from "./DonateForm";

export const dynamic = "force-dynamic";

export default async function DonatePage() {
  let stripeEnabled = false;
  try {
    const { data } = await supabaseAdmin().from("payment_methods").select("enabled").eq("key", "stripe").maybeSingle();
    stripeEnabled = Boolean((data as { enabled?: boolean } | null)?.enabled);
  } catch {
    stripeEnabled = false;
  }
  return <DonateForm stripeEnabled={stripeEnabled} demoPayment={stripeEnabled && stripeTestMode()} />;
}
