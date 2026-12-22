import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabase, type FakeSupabase } from "@/test/fake-supabase";

const mocks = vi.hoisted(() => ({
  db: null as FakeSupabase | null,
  user: { id: "student-1", email: "student@example.test", role: "student" } as { id: string; email: string; role: "student" } | null,
}));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => mocks.db,
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));

import { POST } from "./route";

function request(body: string | object) {
  return new Request("http://localhost/api/coupon/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/coupon/validate", () => {
  beforeEach(() => {
    mocks.user = { id: "student-1", email: "student@example.test", role: "student" };
    mocks.db = createFakeSupabase({
      courses: [{ id: "course-1", title_ar: "Course", price_cents: 10000, is_free: false, is_published: true }],
      coupons: [
        { code: "SAVE25", discount_type: "percent", percent_off: 25, status: "active", used_count: 0, max_uses: null, starts_at: null, expires_at: null },
        { code: "PAUSED", discount_type: "percent", percent_off: 10, status: "paused", used_count: 0, max_uses: null, starts_at: null, expires_at: null },
        { code: "FIXED", discount_type: "amount", amount_off_cents: 1500, status: "active", used_count: 0, max_uses: null, starts_at: null, expires_at: null },
      ],
    });
  });

  it("requires a signed-in student", async () => {
    mocks.user = null;
    const response = await POST(request({ code: "SAVE25", kind: "course", id: "course-1" }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "تسجيل الدخول مطلوب" });
  });

  it("rejects malformed JSON and unknown purchase kinds", async () => {
    expect((await POST(request("{"))).status).toBe(400);
    expect((await POST(request({ code: "SAVE25", kind: "subscription", id: "course-1" }))).status).toBe(400);
    expect((await POST(request({ code: "", kind: "course", id: "course-1" }))).status).toBe(400);
  });

  it("returns 404 when the product is missing or unpublished", async () => {
    const response = await POST(request({ code: "SAVE25", kind: "course", id: "missing" }));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "العنصر غير موجود" });
  });

  it("rejects an unknown or unavailable coupon with a reason", async () => {
    const unknown = await POST(request({ code: "NOPE", kind: "course", id: "course-1" }));
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toEqual({ error: "كود الخصم غير صالح" });

    const paused = await POST(request({ code: "PAUSED", kind: "course", id: "course-1" }));
    expect(paused.status).toBe(400);
    expect((await paused.json()).error).not.toBe("كود الخصم غير صالح");
  });

  it("returns the server-computed percent discount", async () => {
    const response = await POST(request({ code: "save25", kind: "course", id: "course-1" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      code: "SAVE25",
      listCents: 10000,
      discountCents: 2500,
      totalCents: 7500,
    });
  });

  it("returns a clamped fixed discount", async () => {
    const response = await POST(request({ code: "FIXED", kind: "course", id: "course-1" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ discountCents: 1500, totalCents: 8500 });
  });
});
