import { NextResponse } from "next/server";
import Stripe from "stripe";
import { stripeClient } from "@/lib/stripe";
import { fulfillPaidCheckout } from "@/lib/stripe-fulfillment";
import { apiErrorResponse, apiRoute } from "@/lib/api-error";

export const dynamic = "force-dynamic";

/** Webhook — grants access only after every required persistence operation succeeds. */
async function postWebhook(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key) return apiErrorResponse(503, "not configured");

  const stripe = stripeClient();
  const sig = req.headers.get("stripe-signature") || "";
  const payload = await req.text();

  let event: Stripe.Event;
  try {
    // Async verification uses WebCrypto, which works on Workers (sync uses Node crypto).
    event = await stripe.webhooks.constructEventAsync(payload, sig, secret, undefined, Stripe.createSubtleCryptoProvider());
  } catch {
    return apiErrorResponse(400, "invalid signature");
  }

  if (event.type !== "checkout.session.completed") return NextResponse.json({ received: true });

  const session = event.data.object as Stripe.Checkout.Session;
  const metadata = (session.metadata || {}) as Record<string, string>;

  if (metadata.kind === "donation" || metadata.kind === "course" || metadata.kind === "package") {
    const result = await fulfillPaidCheckout(session);
    if (!result.ok) return apiErrorResponse(result.status, result.error);
  }

  return NextResponse.json({ received: true });
}

export const POST = apiRoute("/api/stripe/webhook", postWebhook);
