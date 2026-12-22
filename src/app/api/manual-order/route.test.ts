import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

const mocks = vi.hoisted(() => ({
  upload: vi.fn(async (): Promise<{ error: { message: string } | null }> => ({ error: null })),
  remove: vi.fn(async (): Promise<{ error: { message: string } | null }> => ({ error: null })),
  insertOrder: vi.fn(async (value: unknown): Promise<{ data: Row | null; error: { message: string } | null }> => ({ data: { id: "order-1", value }, error: null })),
  user: { id: "user-1", email: "student@example.test", role: "student" } as Row | null,
}));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => ({
    storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
    from: (table: string) => {
      if (table === "courses") {
        return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "course-1", title_ar: "كورس", price_cents: 10000, is_free: false, is_published: true }, error: null }) }) }) }) };
      }
      if (table === "manual_orders") {
        return { insert: (value: unknown) => ({ select: () => ({ maybeSingle: () => mocks.insertOrder(value) }) }) };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));
vi.mock("@/lib/ratelimit", () => ({ rateLimit: () => ({ ok: true }), clientIp: () => "127.0.0.1" }));

import { POST } from "./route";

function formRequest(withTarget = true) {
  const form = new FormData();
  form.set("email", "a@example.test");
  form.set("whatsapp", "+1000000000");
  if (withTarget) form.set("courseId", "course-1");
  form.set("proof", new File(["proof"], "proof.png", { type: "image/png" }));
  return new Request("http://localhost/api/manual-order", { method: "POST", body: form });
}

describe("POST /api/manual-order", () => {
  beforeEach(() => {
    mocks.user = { id: "user-1", email: "student@example.test", role: "student" };
    mocks.upload.mockReset().mockResolvedValue({ error: null });
    mocks.remove.mockReset().mockResolvedValue({ error: null });
    mocks.insertOrder.mockReset().mockImplementation(async (value: unknown) => ({ data: { id: "order-1", value }, error: null }));
  });

  it("requires a signed-in student", async () => {
    mocks.user = null;
    const response = await POST(formRequest());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "تسجيل الدخول مطلوب" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("returns a shaped validation error for a non-multipart request", async () => {
    const response = await POST(new Request("http://localhost/api/manual-order", { method: "POST", body: "not multipart" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "الحقول والإثبات مطلوبة" });
  });

  it("rejects an order with no course, package, or level target", async () => {
    const response = await POST(formRequest(false));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "الحقول والإثبات مطلوبة" });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.insertOrder).not.toHaveBeenCalled();
  });

  it("stores the server-computed price and returns the order id", async () => {
    const response = await POST(formRequest());
    expect(response.status).toBe(200);
    const body = await response.json() as Row;
    expect(body).toMatchObject({ ok: true, listAmountCents: 10000, discountCents: 0, amountCents: 10000 });
    expect(String(body.orderId)).toMatch(/^[0-9a-f-]{36}$/);
    const inserted = mocks.insertOrder.mock.calls[0][0] as Row;
    expect(inserted).toMatchObject({ id: body.orderId, user_id: "user-1", course_id: "course-1", list_amount: 10000, amount: 10000, status: "pending" });
  });

  it("does not insert an order when proof upload fails", async () => {
    mocks.upload.mockResolvedValue({ error: { message: "storage secret=hidden" } });
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(formRequest());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "تعذّر إرسال الطلب، حاول مرة أخرى." });
    expect(mocks.insertOrder).not.toHaveBeenCalled();
    expect(JSON.stringify(logger.mock.calls)).not.toContain("storage secret=hidden");
  });

  it("removes uploaded proof if order persistence fails", async () => {
    mocks.insertOrder.mockResolvedValue({ data: null, error: { message: "db secret=hidden" } });
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(formRequest());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "تعذّر إرسال الطلب، حاول مرة أخرى." });
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logger.mock.calls)).not.toContain("db secret=hidden");
  });
});
