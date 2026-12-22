import { describe, expect, it } from "vitest";
import { createFakeSupabase } from "@/test/fake-supabase";
import { BOOKING_HOLD_MINUTES, bookingHoldCutoff, expirePendingBookings, isExpiredPendingBooking } from "./booking-expiry";
import type { DbClient } from "@/lib/d1/client";

const now = new Date("2026-12-14T12:00:00.000Z");
const old = "2026-12-14T08:00:00.000Z";
const fresh = "2026-12-14T11:00:00.000Z";
const future = "2099-01-01T10:00:00.000Z";

function dbWith(rows: Record<string, Record<string, unknown>[]>) {
  return createFakeSupabase(rows) as unknown as DbClient & ReturnType<typeof createFakeSupabase>;
}

describe("consultation booking expiry", () => {
  it("holds a pending booking for 3 hours", () => {
    expect(BOOKING_HOLD_MINUTES).toBe(180);
    expect(bookingHoldCutoff(now)).toBe(now.getTime() - 180 * 60_000);
  });

  it("flags only pending bookings past the hold", () => {
    expect(isExpiredPendingBooking({ status: "pending", created_at: old }, now)).toBe(true);
    expect(isExpiredPendingBooking({ status: "pending", created_at: fresh }, now)).toBe(false);
    expect(isExpiredPendingBooking({ status: "confirmed", created_at: old }, now)).toBe(false);
    expect(isExpiredPendingBooking({ status: "pending", created_at: "nope" }, now)).toBe(false);
  });

  it("deletes the expired pending booking and reopens its slot", async () => {
    const db = dbWith({
      consultation_bookings: [{ id: "booking-1", slot_id: "slot-1", status: "pending", created_at: old }],
      consultation_slots: [{ id: "slot-1", status: "booked", starts_at: future }],
    });

    expect(await expirePendingBookings(db, now)).toBe(1);
    expect(db.writes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ table: "consultation_bookings", operation: "delete" }),
        expect.objectContaining({ table: "consultation_slots", operation: "update", value: { status: "open" } }),
      ]),
    );
  });

  it("keeps a fresh pending booking and a confirmed booking", async () => {
    const db = dbWith({
      consultation_bookings: [
        { id: "booking-fresh", slot_id: "slot-1", status: "pending", created_at: fresh },
        { id: "booking-ok", slot_id: "slot-2", status: "confirmed", created_at: old },
      ],
      consultation_slots: [
        { id: "slot-1", status: "booked", starts_at: future },
        { id: "slot-2", status: "booked", starts_at: future },
      ],
    });

    expect(await expirePendingBookings(db, now)).toBe(0);
    expect(db.writes).toEqual([]);
  });

  it("does not reopen a slot whose time already passed", async () => {
    const db = dbWith({
      consultation_bookings: [{ id: "booking-1", slot_id: "slot-1", status: "pending", created_at: old }],
      consultation_slots: [{ id: "slot-1", status: "booked", starts_at: "2026-12-14T09:00:00.000Z" }],
    });

    expect(await expirePendingBookings(db, now)).toBe(1);
    expect(db.writes.filter((write) => write.table === "consultation_slots")).toEqual([]);
  });
});
