import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabase, type FakeSupabase } from "@/test/fake-supabase";

const mocks = vi.hoisted(() => ({
  db: null as FakeSupabase | null,
  user: { id: "student-1", email: "student@example.test", role: "student" } as { id: string; email: string; role: "student" } | null,
  stripeCreate: vi.fn(async (params: Record<string, unknown>) => { void params; return { url: "https://stripe.example/session" }; }),
  customerCreate: vi.fn(async (params: Record<string, unknown>) => { void params; return { id: "cus_demo_1" }; }),
  paymentMethodAttach: vi.fn(async (id: string, params: Record<string, unknown>) => { void id; void params; return { id: "pm_demo_1" }; }),
  paymentMethodUpdate: vi.fn(async (id: string, params: Record<string, unknown>) => { void id; void params; return { id: "pm_demo_1" }; }),
  stripeEnabled: true,
  stripeTestMode: true,
}));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => mocks.db,
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));
vi.mock("@/lib/stripe", () => ({
  stripeEnabled: () => mocks.stripeEnabled,
  stripeTestMode: () => mocks.stripeTestMode,
  stripeClient: () => ({
    checkout: { sessions: { create: mocks.stripeCreate } },
    customers: { create: mocks.customerCreate },
    paymentMethods: { attach: mocks.paymentMethodAttach, update: mocks.paymentMethodUpdate },
    prices: { retrieve: vi.fn(async () => ({ unit_amount: 1200, currency: "usd" })) },
  }),
  currency: () => "USD",
}));

import { POST } from "./route";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
});

function request(body: string | object, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/stripe/checkout", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/stripe/checkout", () => {
  beforeEach(() => {
    mocks.user = { id: "student-1", email: "student@example.test", role: "student" };
    mocks.db = createFakeSupabase({
      courses: [
        { id: "free-course", title_ar: "Free", is_free: true, is_published: true },
        { id: "paid-course", title_ar: "Paid", price_cents: 1200, is_free: false, is_published: true },
        { id: "draft-course", title_ar: "Draft", price_cents: 1200, is_free: false, is_published: false },
      ],
      packages: [{ id: "package-1", title_ar: "Bundle", price_cents: 2400, is_active: true }],
    });
    mocks.stripeCreate.mockClear();
    mocks.customerCreate.mockClear();
    mocks.paymentMethodAttach.mockClear();
    mocks.paymentMethodUpdate.mockClear();
    process.env.NEXT_PUBLIC_SITE_URL = "https://academy.example";
    mocks.stripeEnabled = true;
    mocks.stripeTestMode = true;
  });

  it("enrolls a free course even when Stripe and online payment are off", async () => {
    mocks.stripeEnabled = false;
    mocks.db = createFakeSupabase({
      courses: [{ id: "free-course", is_free: true, is_published: true }],
      payment_methods: [{ key: "stripe", enabled: false }],
    });
    const response = await POST(request({ type: "course", courseId: "free-course" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "/my?enrolled=free-course" });
    expect(mocks.db?.upserts).toContainEqual({
      table: "access",
      value: expect.objectContaining({ user_id: "student-1", course_id: "free-course", source: "free" }),
    });
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
  });

  it.each([
    { body: { type: "course", courseId: "paid-course" }, label: "course" },
    { body: { type: "package", packageId: "package-1" }, label: "package" },
    { body: { type: "donation", amountCents: 500 }, label: "donation" },
  ])("returns 503 for $label while the Stripe toggle is off", async ({ body }) => {
    mocks.db = createFakeSupabase({
      courses: [{ id: "paid-course", title_ar: "Paid", price_cents: 1200, is_free: false, is_published: true }],
      packages: [{ id: "package-1", title_ar: "Bundle", price_cents: 2400, is_active: true }],
      payment_methods: [{ key: "stripe", enabled: false }],
    });
    const response = await POST(request(body));
    expect(response.status).toBe(503);
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
  });

  it("uses the configured canonical origin for checkout return URLs", async () => {
    await POST(request({ type: "donation", amountCents: 500 }));

    expect(mocks.stripeCreate).toHaveBeenCalledWith(expect.objectContaining({
      success_url: "https://academy.example/api/stripe/confirm?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "https://academy.example/donate",
    }));
  });

  it("uses the public request origin when the configured origin is loopback", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3000";

    await POST(request({ type: "donation", amountCents: 500 }, {
      host: "malooky-preview.freebuff.site",
      "x-forwarded-host": "malooky-preview.freebuff.site",
      "x-forwarded-proto": "https",
    }));

    expect(mocks.stripeCreate).toHaveBeenCalledWith(expect.objectContaining({
      success_url: "https://malooky-preview.freebuff.site/api/stripe/confirm?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "https://malooky-preview.freebuff.site/donate",
    }));
  });

  it("does not create a checkout session when no canonical origin is configured", async () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;

    const response = await POST(request({ type: "donation", amountCents: 500 }));

    expect(response.status).toBe(503);
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
  });

  it.each([
    { body: { type: "course", courseId: "paid-course" }, label: "paid course" },
    { body: { type: "package", packageId: "package-1" }, label: "package" },
  ])("does not create a $label session without the configured origin", async ({ body }) => {
    delete process.env.NEXT_PUBLIC_SITE_URL;

    const response = await POST(request(body));

    expect(response.status).toBe(503);
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
  });

  it("returns a shaped validation error for malformed JSON", async () => {
    const response = await POST(request("{"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "نوع غير معروف" });
  });

  it.each(["", "abc", 99.5, Number.MAX_SAFE_INTEGER + 1])("rejects invalid donation amount %s", async (amountCents) => {
    const response = await POST(request({ type: "donation", amountCents }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "مبلغ غير صالح" });
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
  });

  it("does not report free enrollment when the access write fails", async () => {
    const secret = "database-password=hidden";
    mocks.db = createFakeSupabase({ courses: [{ id: "free-course", is_free: true, is_published: true }] }, {
      "access.upsert": { message: secret },
    });
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(request({ type: "course", courseId: "free-course" }));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "تعذّر بدء عملية الدفع، حاول مرة أخرى." });
    expect(JSON.stringify(logger.mock.calls)).not.toContain(secret);
  });

  it("rejects checkout for an unpublished course without creating a session", async () => {
    const response = await POST(request({ type: "course", courseId: "draft-course" }));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "الكورس غير موجود" });
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
  });

  it("does not create a session when the course lookup fails", async () => {
    const secret = "database-password=hidden";
    mocks.db = createFakeSupabase({}, { courses: { message: secret } });
    const response = await POST(request({ type: "course", courseId: "course-1" }));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "تعذّر بدء عملية الدفع، حاول مرة أخرى." });
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
  });

  it("creates a normal Checkout session with a saved test-card customer when demoCard is true in test mode", async () => {
    const response = await POST(request({ type: "course", courseId: "paid-course", demoCard: true }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://stripe.example/session" });
    expect(mocks.customerCreate).toHaveBeenCalledWith({ email: "student@example.test", name: "student" });
    expect(mocks.paymentMethodAttach).toHaveBeenCalledWith("pm_card_visa", { customer: "cus_demo_1" });
    expect(mocks.paymentMethodUpdate).toHaveBeenCalledWith("pm_demo_1", expect.objectContaining({
      allow_redisplay: "always",
      billing_details: expect.objectContaining({
        name: "student",
        email: "student@example.test",
        address: expect.objectContaining({ country: "US", postal_code: "42424" }),
      }),
    }));
    expect(mocks.stripeCreate).toHaveBeenCalledWith(expect.objectContaining({
      customer: "cus_demo_1",
      metadata: { kind: "course", courseId: "paid-course", userId: "student-1" },
      success_url: "https://academy.example/api/stripe/confirm?session_id={CHECKOUT_SESSION_ID}",
    }));
    const sessionParams = mocks.stripeCreate.mock.calls[0]?.[0];
    expect(sessionParams).not.toHaveProperty("customer_email");
    expect((mocks.db?.upserts || []).filter(({ table }) => table === "access")).toHaveLength(0);
  });

  it("creates a normal Checkout session for a demo donation with the donor saved on the test customer", async () => {
    mocks.db = createFakeSupabase({ payment_methods: [{ key: "stripe", enabled: true }], donations: [] });
    const response = await POST(request({ type: "donation", amountCents: 500, name: "Dana", email: "dana@example.test", demoCard: true }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://stripe.example/session" });
    expect(mocks.customerCreate).toHaveBeenCalledWith({ email: "dana@example.test", name: "Dana" });
    expect(mocks.stripeCreate).toHaveBeenCalledWith(expect.objectContaining({
      customer: "cus_demo_1",
      metadata: { kind: "donation", name: "Dana", email: "dana@example.test" },
    }));
    expect(mocks.db.upserts).not.toContainEqual(expect.objectContaining({ table: "donations" }));
  });

  it("refuses demoCard checkout outside test mode", async () => {
    mocks.stripeTestMode = false;
    const response = await POST(request({ type: "course", courseId: "paid-course", demoCard: true }));
    expect(response.status).toBe(503);
    expect(mocks.customerCreate).not.toHaveBeenCalled();
    expect(mocks.stripeCreate).not.toHaveBeenCalled();
    expect((mocks.db?.upserts || []).filter(({ table }) => table === "access")).toHaveLength(0);
  });
});
