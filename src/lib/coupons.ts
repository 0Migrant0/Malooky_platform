import type { Coupon } from "./types";

export type CouponState = "active" | "paused" | "stopped" | "not_started" | "expired" | "exhausted";

export type CouponQuote =
  | { ok: true; code: string; discountCents: number; totalCents: number }
  | { ok: false; state: Exclude<CouponState, "active"> };

/** Availability is computed at read time, so start/stop/pause need no cron. */
export function couponState(coupon: Coupon, now: Date = new Date()): CouponState {
  if (coupon.status === "stopped") return "stopped";
  if (coupon.status === "paused") return "paused";
  if (coupon.starts_at && now.getTime() < new Date(coupon.starts_at).getTime()) return "not_started";
  if (coupon.expires_at && now.getTime() >= new Date(coupon.expires_at).getTime()) return "expired";
  if (coupon.max_uses != null && coupon.used_count >= coupon.max_uses) return "exhausted";
  return "active";
}

/** Discount in integer cents, never negative and never above the list price. */
export function couponDiscountCents(listCents: number, coupon: Coupon): number {
  const list = Math.max(0, Math.round(listCents));
  const raw = coupon.discount_type === "amount"
    ? Number(coupon.amount_off_cents || 0)
    : Math.floor((list * Number(coupon.percent_off || 0)) / 100);
  return Math.min(list, Math.max(0, Math.round(raw)));
}

export function couponQuote(listCents: number, coupon: Coupon, now: Date = new Date()): CouponQuote {
  const state = couponState(coupon, now);
  if (state !== "active") return { ok: false, state };
  const discountCents = couponDiscountCents(listCents, coupon);
  const list = Math.max(0, Math.round(listCents));
  return { ok: true, code: coupon.code, discountCents, totalCents: list - discountCents };
}

/** Maps a reservation helper's reason string to a safe Arabic message. */
export function couponReasonMessage(reason: string): string {
  const known: Record<string, Exclude<CouponState, "active">> = {
    stopped: "stopped",
    paused: "paused",
    not_started: "not_started",
    expired: "expired",
    exhausted: "exhausted",
  };
  const state = known[reason];
  return state ? couponRefusal(state) : "كود الخصم غير صالح";
}

/** Arabic message for a refused code; safe to return from the API. */
export function couponRefusal(state: Exclude<CouponState, "active">): string {
  switch (state) {
    case "stopped":
      return "هذا الكود متوقف";
    case "paused":
      return "هذا الكود موقوف مؤقتاً";
    case "not_started":
      return "هذا الكود لم يبدأ بعد";
    case "expired":
      return "انتهت صلاحية هذا الكود";
    case "exhausted":
      return "انتهى عدد استخدامات هذا الكود";
    default:
      return "كود الخصم غير صالح";
  }
}
