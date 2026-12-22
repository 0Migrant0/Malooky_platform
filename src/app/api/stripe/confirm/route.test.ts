import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabase, type FakeSupabase } from "@/test/fake-supabase";

const mocks = vi.hoisted(() => ({
  db: null as FakeSupabase | null,
  user: { id: "student-1", email: "student@example.test", role: "student" } as { id: string; email: string; role: "student" } | null,
  retrieve: vi.fn(),
  stripeEnabled: true,
  siteUrl: null as string | null,
}));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => mocks.db,
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));
vi.mock("@/lib/stripe", () => ({
  stripeEnabled: () => mocks.stripeEnabled,
  siteUrl: () => mocks.siteUrl,
  stripeClient: () => ({ checkout: { sessions: { retrieve: mocks.retrieve } } }),
}));

import { GET } from "./route";

function request(sessionId = "cs_test_1") {
  return new Request(`http://localhost/api/stripe/confirm?session_id=${sessionId}`);
}

describe("GET /api/stripe/confirm", () => {
  beforeEach(() => {
    mocks.user = { id: "student-1", email: "student@example.test", role: "student" };
    mocks.stripeEnabled = true;
    mocks.siteUrl = null;
    mocks.db = createFakeSupabase({ courses: [{ id: "course-1", is_published: true }] });
    mocks.retrieve.mockReset().mockResolvedValue({
      payment_status: "paid",
      metadata: { kind: "course", userId: "student-1", courseId: "course-1" },
    });
  });

  it("grants access and redirects to my courses after a paid session", async () => {
    const response = await GET(request());
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/my?checkout=success");
    expect(mocks.db?.upserts).toContainEqual({
      table: "access",
      value: expect.objectContaining({ user_id: "student-1", course_id: "course-1", source: "purchase" }),
    });
  });

  it("keeps one access row when the same paid session is confirmed twice", async () => {
    const rows: Record<string, Record<string, unknown>[]> = {
      courses: [{ id: "course-1", is_published: true }],
      access: [],
    };
    mocks.db = createFakeSupabase(rows);

    const first = await GET(request());
    expect(first.headers.get("location")).toBe("http://localhost/my?checkout=success");
    // Apply the first confirmation's write to the fake table so the second call reads it.
    for (const { table, value } of mocks.db.upserts) {
      if (table === "access") rows.access.push({ ...(value as Record<string, unknown>) });
    }

    const second = await GET(request());
    expect(second.headers.get("location")).toBe("http://localhost/my?checkout=success");
    expect(rows.access).toHaveLength(1);
    expect(rows.access[0]).toMatchObject({ user_id: "student-1", course_id: "course-1", level_id: null, source: "purchase" });
    expect(mocks.db.upserts.filter(({ table }) => table === "access")).toHaveLength(1);
    expect(mocks.db.writes.filter(({ table }) => table === "access")).toHaveLength(1);
  });

  it("saves a paid donation without login and redirects to the thanks page", async () => {
    mocks.user = null;
    mocks.db = createFakeSupabase({ donations: [] });
    mocks.retrieve.mockResolvedValue({
      id: "cs_test_donation_1",
      payment_status: "paid",
      amount_total: 500,
      metadata: { kind: "donation", name: "Demo Donor", email: "donor@example.test" },
    });

    const response = await GET(request("cs_test_donation_1"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/donate?thanks=1");
    expect(mocks.db.upserts).toContainEqual({
      table: "donations",
      value: {
        id: "stripe-donation:cs_test_donation_1",
        name: "Demo Donor",
        email: "donor@example.test",
        amount_cents: 500,
        source: "stripe",
      },
    });
  });

  it("reuses one donation row id when the same paid session is confirmed twice", async () => {
    mocks.user = null;
    mocks.db = createFakeSupabase({ donations: [] });
    mocks.retrieve.mockResolvedValue({
      id: "cs_test_donation_1",
      payment_status: "paid",
      amount_total: 500,
      metadata: { kind: "donation", name: "Demo Donor" },
    });

    await GET(request("cs_test_donation_1"));
    await GET(request("cs_test_donation_1"));

    const rows = mocks.db.upserts.filter(({ table }) => table === "donations");
    expect(rows).toHaveLength(2);
    expect(rows[0].value).toEqual(rows[1].value);
    expect((rows[0].value as { id: string }).id).toBe("stripe-donation:cs_test_donation_1");
  });

  it("does not grant access when the session is not paid", async () => {
    mocks.retrieve.mockResolvedValue({
      payment_status: "unpaid",
      metadata: { kind: "course", userId: "student-1", courseId: "course-1" },
    });
    const response = await GET(request());
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/my?checkout=pending");
    expect(mocks.db?.writes).toEqual([]);
  });

  it("does not grant access for another user's session", async () => {
    mocks.retrieve.mockResolvedValue({
      payment_status: "paid",
      metadata: { kind: "course", userId: "someone-else", courseId: "course-1" },
    });
    const response = await GET(request());
    expect(response.headers.get("location")).toBe("http://localhost/my?checkout=error");
    expect(mocks.db?.writes).toEqual([]);
  });

  it("redirects to the configured site origin", async () => {
    mocks.siteUrl = "http://127.0.0.1:3000";
    const response = await GET(request());
    expect(response.headers.get("location")).toBe("http://127.0.0.1:3000/my?checkout=success");
  });

  it("redirects to login when there is no session", async () => {
    mocks.user = null;
    const response = await GET(request());
    expect(response.headers.get("location")).toBe("http://localhost/login?next=/my");
  });
});
