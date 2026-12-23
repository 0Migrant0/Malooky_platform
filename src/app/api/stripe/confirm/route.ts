import { NextResponse } from "next/server";
import { stripeClient, stripeEnabled } from "@/lib/stripe";
import { paymentReturnOrigin } from "@/lib/site-origin";
import { getUserFromCookies } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { apiErrorResponse, apiRoute, failedApiOperation } from "@/lib/api-error";
import { fulfillPaidCheckout } from "@/lib/stripe-fulfillment";

export const dynamic = "force-dynamic";

/**
 * يعود إليها Stripe بعد الدفع (success_url). تتحقق من الجلسة وتمنح الوصول،
 * ثم تحوّل الطالب إلى «كورساتي». تعمل محلياً دون webhook عام.
 */
async function getConfirm(req: Request) {
  const url = new URL(req.url);
  const origin = paymentReturnOrigin(req) ?? url.origin;
  const sessionId = url.searchParams.get("session_id") || "";
  const rl = rateLimit(`confirm:${clientIp(req)}`, 20, 60_000);
  if (!rl.ok) return apiErrorResponse(429, "طلبات كثيرة", "checkout");
  if (!stripeEnabled()) return apiErrorResponse(503, "الدفع غير متاح حالياً، حاول مرة أخرى لاحقاً.", "checkout");
  if (!sessionId) return NextResponse.redirect(new URL("/my?checkout=error", origin), 303);

  try {
    const session = await stripeClient().checkout.sessions.retrieve(sessionId);
    const metadata = (session.metadata || {}) as Record<string, string>;

    // Donations do not need an account; the session id makes the saved row idempotent.
    if (metadata.kind === "donation") {
      if (session.payment_status !== "paid") return NextResponse.redirect(new URL("/donate?checkout=pending", origin), 303);
      const result = await fulfillPaidCheckout(session);
      if (!result.ok) return NextResponse.redirect(new URL("/donate?checkout=error", origin), 303);
      return NextResponse.redirect(new URL("/donate?thanks=1", origin), 303);
    }

    const me = await getUserFromCookies({ throwOnError: true });
    if (!me) return NextResponse.redirect(new URL("/login?next=/my", origin), 303);

    if (metadata.userId !== me.id) return NextResponse.redirect(new URL("/my?checkout=error", origin), 303);
    if (session.payment_status !== "paid") return NextResponse.redirect(new URL("/my?checkout=pending", origin), 303);

    const result = await fulfillPaidCheckout(session);
    if (!result.ok) return NextResponse.redirect(new URL("/my?checkout=error", origin), 303);
    return NextResponse.redirect(new URL("/my?checkout=success", origin), 303);
  } catch (error) {
    return failedApiOperation("/api/stripe/confirm", error, "checkout");
  }
}

export const GET = apiRoute("/api/stripe/confirm", getConfirm, "checkout");
