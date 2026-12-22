import Stripe from "stripe";
import { configuredSiteOrigin } from "@/lib/site-origin";

let cached: Stripe | null = null;

export function stripeClient(): Stripe {
  if (cached) return cached;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY missing");
  // Workers have no Node http/https module; the default client hangs and returns 502.
  // The fetch client uses the runtime's global fetch and works on both Node and Workers.
  cached = new Stripe(key, {
    apiVersion: "2024-12-18.acacia" as Stripe.LatestApiVersion,
    httpClient: Stripe.createFetchHttpClient(),
  });
  return cached;
}

/** الدفع متاح بمجرد وجود مفتاح Stripe؛ الـ webhook اختياري لأن مسار التأكيد يمنح الوصول أيضاً. */
export function stripeEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function siteUrl(): string | null {
  return configuredSiteOrigin();
}

export function currency(): string {
  return process.env.NEXT_PUBLIC_CURRENCY || "USD";
}

/** الدفع التجريبي التلقائي متاح فقط عندما يكون مفتاح Stripe مفتاح اختبار. */
export function stripeTestMode(): boolean {
  return /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY || "");
}
