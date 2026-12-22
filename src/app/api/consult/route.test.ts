import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;

const mocks = vi.hoisted(() => ({
  user: { id: "user-1", email: "student@example.test", role: "student" } as Row | null,
  slot: { id: "slot-1", type_id: "type-1", starts_at: "2099-01-01T10:00:00.000Z", status: "open" } as Row,
  type: { id: "type-1", title_ar: "استشارة", duration_minutes: 30, price_cents: 5000, is_active: true } as Row | null,
  lockRows: 1,
  inserted: null as Row | null,
  bookings: [] as Row[],
  email: vi.fn(async () => true),
}));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === "consultation_slots") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.slot, error: null }) }) }),
          update: (values: Row) => ({
            eq: () => ({
              eq: () => ({
                select: async () => {
                  if (!mocks.lockRows) return { data: [], error: null };
                  mocks.slot = { ...mocks.slot, ...values };
                  return { data: [{ ...mocks.slot }], error: null };
                },
              }),
              then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(resolve),
            }),
          }),
        };
      }
      if (table === "consultation_types") {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.type, error: null }) }) }) };
      }
      if (table === "consultation_bookings") {
        return {
          insert: (values: Row) => ({
            select: () => ({
              maybeSingle: async () => {
                // Mirrors consultation_bookings_active_slot_idx: only active
                // statuses claim a slot, cancelled rows stay in history.
                const active = ["pending", "confirmed", "completed"];
                const taken = mocks.bookings.some(
                  (row) => row.slot_id === values.slot_id && active.includes(String(row.status)),
                );
                if (taken) {
                  return {
                    data: null,
                    error: {
                      code: "23505",
                      message: 'duplicate key value violates unique constraint "consultation_bookings_active_slot_idx"',
                    },
                  };
                }
                mocks.bookings.push(values);
                mocks.inserted = values;
                return { data: values, error: null };
              },
            }),
          }),
          delete: () => ({
            eq: async (column: string, value: unknown) => {
              mocks.bookings = mocks.bookings.filter((row) => row[column] !== value);
              return { data: null, error: null };
            },
          }),
          update: () => ({ eq: async () => ({ data: null, error: null }) }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
    rpc: async () => ({ data: { ok: true, discountCents: 0, totalCents: 5000 }, error: null }),
  }),
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));
vi.mock("@/lib/ratelimit", () => ({ rateLimit: () => ({ ok: true }), clientIp: () => "127.0.0.1" }));
vi.mock("@/lib/email", () => ({ sendBookingNotification: mocks.email }));

import { POST } from "./route";

function request(body: unknown) {
  return new Request("http://localhost/api/consult", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const valid = { slotId: "slot-1", name: "A", email: "a@example.test", whatsapp: "+10000000000" };

describe("POST /api/consult", () => {
  beforeEach(() => {
    mocks.user = { id: "user-1", email: "student@example.test", role: "student" };
    mocks.slot = { id: "slot-1", type_id: "type-1", starts_at: "2099-01-01T10:00:00.000Z", status: "open" };
    mocks.type = { id: "type-1", title_ar: "استشارة", duration_minutes: 30, price_cents: 5000, is_active: true };
    mocks.lockRows = 1;
    mocks.inserted = null;
    mocks.bookings = [];
    mocks.email.mockReset().mockResolvedValue(true);
  });

  it("requires login", async () => {
    mocks.user = null;
    const response = await POST(request(valid));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "تسجيل الدخول مطلوب" });
  });

  it("returns a shaped error for malformed JSON", async () => {
    const response = await POST(request("{"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "بيانات الاستشارة غير صالحة" });
  });

  it("refuses a slot that is no longer open", async () => {
    mocks.slot = { ...mocks.slot, status: "booked" };
    const response = await POST(request(valid));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "الموعد لم يعد متاحاً" });
    expect(mocks.inserted).toBeNull();
  });

  it("refuses when the conditional slot lock loses the race", async () => {
    mocks.lockRows = 0;
    const response = await POST(request(valid));
    expect(response.status).toBe(409);
    expect(mocks.inserted).toBeNull();
  });

  it("books the slot with the type price snapshot and notifies the admin", async () => {
    const response = await POST(request(valid));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      booking: { status: "pending", listCents: 5000, discountCents: 0, totalCents: 5000 },
    });
    expect(mocks.inserted).toMatchObject({
      slot_id: "slot-1",
      type_id: "type-1",
      user_id: "user-1",
      list_amount_cents: 5000,
      amount_cents: 5000,
      status: "pending",
    });
    expect(mocks.slot.status).toBe("booked");
    expect(mocks.email).toHaveBeenCalledOnce();
  });

  it("rebooks a slot whose only booking was cancelled", async () => {
    mocks.bookings = [{ id: "booking-old", slot_id: "slot-1", status: "cancelled" }];
    const response = await POST(request(valid));
    expect(response.status).toBe(200);
    expect(mocks.bookings).toHaveLength(2);
    expect(mocks.bookings[1]).toMatchObject({ slot_id: "slot-1", status: "pending" });
    expect(mocks.slot.status).toBe("booked");
  });

  it("rejects a second active booking for the same slot through the partial unique index", async () => {
    mocks.bookings = [{ id: "booking-active", slot_id: "slot-1", status: "pending" }];
    const response = await POST(request(valid));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "الموعد لم يعد متاحاً" });
    expect(mocks.bookings).toHaveLength(1);
    expect(mocks.inserted).toBeNull();
    expect(mocks.slot.status).toBe("booked");
  });

  it("still books when the admin email fails", async () => {
    mocks.email.mockResolvedValue(false);
    const response = await POST(request(valid));
    expect(response.status).toBe(200);
    expect(mocks.inserted).not.toBeNull();
  });
});
