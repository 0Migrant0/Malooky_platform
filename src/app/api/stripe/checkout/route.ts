import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripeClient, stripeEnabled, stripeTestMode, currency } from "@/lib/stripe";
import { paymentReturnOrigin } from "@/lib/site-origin";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { apiErrorResponse, apiRoute, failedApiOperation } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const PAY_UNAVAILABLE = "الدفع غير متاح حالياً، حاول مرة أخرى لاحقاً.";
const DEMO_CUSTOMER_EMAIL = "demo@malooky.test";
const DEMO_CUSTOMER_NAME = "Malooky Demo";

/**
 * عميل Stripe تجريبي ببطاقة اختبار محفوظة (pm_card_visa) قابلة لإعادة العرض
 * مع billing_details كاملة، فيعبّئ Stripe حقول البطاقة والاسم والبريد في صفحة
 * الدفع بنفس مسار الدفع العادي. يعمل فقط عندما يكون مفتاح Stripe مفتاح اختبار.
 */
async function createDemoCustomer(stripe: Stripe, email: string, name: string): Promise<Stripe.Customer> {
  const customer = await stripe.customers.create({ email, name });
  const attached = await stripe.paymentMethods.attach("pm_card_visa", { customer: customer.id });
  await stripe.paymentMethods.update(attached.id, {
    allow_redisplay: "always",
    billing_details: {
      name,
      email,
      address: { country: "US", postal_code: "42424", line1: "1 Demo Street", city: "San Francisco", state: "CA" },
    },
  });
  return customer;
}

async function postCheckout(req: Request) {
  let body: Record<string, unknown> | null;
  try {
    const parsed: unknown = await req.json();
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return apiErrorResponse(400, "نوع غير معروف", "checkout");
  }
  if (!body) return apiErrorResponse(400, "نوع غير معروف", "checkout");
  const rl = rateLimit(`checkout:${clientIp(req)}`, 20, 60_000);
  if (!rl.ok) return apiErrorResponse(429, "طلبات كثيرة", "checkout");
  const type = String(body.type || "");
  if (type !== "donation" && type !== "course" && type !== "package") return apiErrorResponse(400, "نوع غير معروف", "checkout");
  const demoCard = body.demoCard === true;
  // Online payment is operator-controlled: the dashboard toggle disables Stripe without
  // removing the integration. Free course enrollment does not need Stripe and stays open.
  const { data: stripeMethod } = await supabaseAdmin().from("payment_methods").select("enabled").eq("key", "stripe").maybeSingle();
  const onlinePaymentEnabled = !stripeMethod || (stripeMethod as { enabled?: boolean }).enabled !== false;
  try {
    const me = type === "donation" ? null : await getUserFromCookies({ throwOnError: true });
    const db = type === "donation" ? null : supabaseAdmin();
    if (type === "donation") {
      if (!stripeEnabled() || !onlinePaymentEnabled) return apiErrorResponse(503, PAY_UNAVAILABLE, "donation");
      const stripe = stripeClient();
      const rawAmount = body.amountCents;
      const amountCents = typeof rawAmount === "number" ? rawAmount : NaN;
      if (!Number.isSafeInteger(amountCents) || amountCents < 100) {
        return apiErrorResponse(400, "مبلغ غير صالح", "donation");
      }
      const base = paymentReturnOrigin(req);
      if (!base) return apiErrorResponse(503, undefined, "checkout");
      let demoCustomer: Stripe.Customer | null = null;
      if (demoCard) {
        if (!stripeTestMode()) return apiErrorResponse(503, PAY_UNAVAILABLE, "donation");
        const donorEmail = String(body?.email || "").trim() || DEMO_CUSTOMER_EMAIL;
        const donorName = String(body?.name || "").trim() || DEMO_CUSTOMER_NAME;
        demoCustomer = await createDemoCustomer(stripe, donorEmail, donorName);
      }
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: currency().toLowerCase(),
              product_data: { name: "تبرع لدعم منصة ملوكي" },
              unit_amount: amountCents,
            },
            quantity: 1,
          },
        ],
        ...(demoCustomer ? { customer: demoCustomer.id } : {}),
        metadata: { kind: "donation", name: String(body?.name || ""), email: String(body?.email || "") },
        success_url: `${base}/api/stripe/confirm?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/donate`,
      });
      return NextResponse.json({ url: session.url });
    }

    if (!me) return apiErrorResponse(401, "تسجيل الدخول مطلوب", "checkout");

    if (type === "course") {
      const courseId = String(body?.courseId || "");
      const { data: course, error: courseError } = await db!.from("courses").select("id,title_ar,price_cents,is_free,stripe_price_id,is_free_preview").eq("id", courseId).eq("is_published", true).maybeSingle();
      if (courseError) return failedApiOperation("/api/stripe/checkout", courseError, "checkout");
      if (!course) return apiErrorResponse(404, "الكورس غير موجود", "checkout");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const c = course as any;
      if (c.is_free) {
        // تسجيل مجاني فوري
        const { error: accessError } = await db!.from("access").upsert(
          { user_id: me.id, course_id: courseId, source: "free" },
          { onConflict: "user_id,course_id,level_id" },
        );
        if (accessError) return failedApiOperation("/api/stripe/checkout", accessError, "checkout");
        return NextResponse.json({ url: `/my?enrolled=${courseId}` });
      }
      if (!stripeEnabled() || !onlinePaymentEnabled) return apiErrorResponse(503, PAY_UNAVAILABLE, "checkout");
      const stripe = stripeClient();
      const base = paymentReturnOrigin(req);
      if (!base) return apiErrorResponse(503, undefined, "checkout");
      let demoCustomer: Stripe.Customer | null = null;
      if (demoCard) {
        if (!stripeTestMode()) return apiErrorResponse(503, PAY_UNAVAILABLE, "checkout");
        const demoEmail = me.email || DEMO_CUSTOMER_EMAIL;
        const demoName = demoEmail.split("@")[0] || DEMO_CUSTOMER_NAME;
        demoCustomer = await createDemoCustomer(stripe, demoEmail, demoName);
      }
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: c.stripe_price_id
          ? [{ price: c.stripe_price_id, quantity: 1 }]
          : [
              {
                price_data: {
                  currency: currency().toLowerCase(),
                  product_data: { name: c.title_ar },
                  unit_amount: c.price_cents ?? 0,
                },
                quantity: 1,
              },
            ],
        ...(demoCustomer ? { customer: demoCustomer.id } : { customer_email: me.email }),
        metadata: { kind: "course", courseId, userId: me.id },
        success_url: `${base}/api/stripe/confirm?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/courses?checkout=cancel`,
      });
      return NextResponse.json({ url: session.url });
    }

    if (type === "package") {
      if (!stripeEnabled() || !onlinePaymentEnabled) return apiErrorResponse(503, PAY_UNAVAILABLE, "checkout");
      const stripe = stripeClient();
      const packageId = String(body?.packageId || "");
      const { data: pkg, error: packageError } = await db!.from("packages").select("*").eq("id", packageId).eq("is_active", true).maybeSingle();
      if (packageError) return failedApiOperation("/api/stripe/checkout", packageError, "checkout");
      if (!pkg) return apiErrorResponse(404, "الباقة غير موجودة", "checkout");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const p = pkg as any;
      const base = paymentReturnOrigin(req);
      if (!base) return apiErrorResponse(503, undefined, "checkout");
      let demoCustomer: Stripe.Customer | null = null;
      if (demoCard) {
        if (!stripeTestMode()) return apiErrorResponse(503, PAY_UNAVAILABLE, "checkout");
        const demoEmail = me.email || DEMO_CUSTOMER_EMAIL;
        const demoName = demoEmail.split("@")[0] || DEMO_CUSTOMER_NAME;
        demoCustomer = await createDemoCustomer(stripe, demoEmail, demoName);
      }
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: p.stripe_price_id
          ? [{ price: p.stripe_price_id, quantity: 1 }]
          : [
              {
                price_data: {
                  currency: currency().toLowerCase(),
                  product_data: { name: p.title_ar },
                  unit_amount: p.price_cents,
                },
                quantity: 1,
              },
            ],
        ...(demoCustomer ? { customer: demoCustomer.id } : { customer_email: me.email }),
        metadata: { kind: "package", packageId, userId: me.id },
        success_url: `${base}/api/stripe/confirm?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/courses?checkout=cancel`,
      });
      return NextResponse.json({ url: session.url });
    }

    return apiErrorResponse(400, "نوع غير معروف", "checkout");
  } catch (e) {
    return failedApiOperation("/api/stripe/checkout", e, type === "donation" ? "donation" : "checkout");
  }
}

export const POST = apiRoute("/api/stripe/checkout", postCheckout, "checkout");
