import type { DbClient } from "@/lib/d1/client";

/** A pending booking holds its slot for 3 hours, then the hold is released. */
export const BOOKING_HOLD_MINUTES = 180;

type Row = Record<string, unknown>;

export function bookingHoldCutoff(now: Date = new Date()): number {
  return now.getTime() - BOOKING_HOLD_MINUTES * 60_000;
}

/** True when a booking is still pending after the 3-hour hold. */
export function isExpiredPendingBooking(booking: Row, now: Date = new Date()): boolean {
  if (booking.status !== "pending") return false;
  const created = Date.parse(String(booking.created_at ?? ""));
  if (Number.isNaN(created)) return false;
  return created <= bookingHoldCutoff(now);
}

/**
 * Deletes pending bookings older than 3 hours and puts their slots back on sale,
 * so the expired seat leaves the booking page and can be picked again.
 * Best effort: a failure never breaks the page or request that calls it.
 */
export async function expirePendingBookings(db: DbClient, now: Date = new Date()): Promise<number> {
  try {
    const listed = await db
      .from("consultation_bookings")
      .select("id,slot_id,coupon_code,status,created_at")
      .eq("status", "pending");
    if (listed.error || !Array.isArray(listed.data)) return 0;
    const stale = (listed.data as Row[]).filter((booking) => isExpiredPendingBooking(booking, now));
    if (!stale.length) return 0;

    const removed: Row[] = [];
    for (const booking of stale) {
      const deleted = await db.from("consultation_bookings").delete().eq("id", String(booking.id));
      if (deleted.error) continue;
      removed.push(booking);
    }
    if (!removed.length) return 0;

    for (const booking of removed) {
      if (!booking.coupon_code) continue;
      try {
        await db.rpc("release_coupon", {
          p_code: booking.coupon_code,
          p_kind: "consultation",
          p_order_id: booking.id,
        });
      } catch {
        // Coupon release is best effort; the booking is already gone.
      }
    }

    const slotIds = Array.from(new Set(removed.map((booking) => String(booking.slot_id || "")).filter(Boolean)));
    if (slotIds.length) {
      const slots = await db.from("consultation_slots").select("id,starts_at,status").in("id", slotIds);
      const slotRows = (Array.isArray(slots.data) ? slots.data : []) as Row[];
      for (const slot of slotRows) {
        if (slot.status !== "booked") continue;
        const startsAt = Date.parse(String(slot.starts_at ?? ""));
        if (!Number.isNaN(startsAt) && startsAt <= now.getTime()) continue;
        await db.from("consultation_slots").update({ status: "open" }).eq("id", String(slot.id));
      }
    }

    return removed.length;
  } catch {
    return 0;
  }
}
