import { describe, expect, it } from "vitest";
import { couponDiscountCents, couponQuote, couponState, couponRefusal } from "./coupons";
import type { Coupon } from "./types";

const base: Coupon = {
  code: "SAVE10",
  discount_type: "percent",
  percent_off: 10,
  amount_off_cents: null,
  max_uses: null,
  used_count: 0,
  starts_at: null,
  expires_at: null,
  status: "active",
};

const now = new Date("2026-12-02T12:00:00.000Z");

describe("couponState", () => {
  it("returns active for a live unlimited coupon", () => {
    expect(couponState(base, now)).toBe("active");
  });

  it.each([
    [{ status: "paused" as const }, "paused"],
    [{ status: "stopped" as const }, "stopped"],
    [{ starts_at: "2027-01-01T00:00:00.000Z" }, "not_started"],
    [{ expires_at: "2026-01-01T00:00:00.000Z" }, "expired"],
    [{ max_uses: 3, used_count: 3 }, "exhausted"],
  ])("reports %o as %s", (patch, expected) => {
    expect(couponState({ ...base, ...patch }, now)).toBe(expected);
  });

  it("keeps a paused coupon paused even when it has uses left", () => {
    expect(couponState({ ...base, status: "paused", max_uses: 10, used_count: 1 }, now)).toBe("paused");
  });
});

describe("couponDiscountCents", () => {
  it("floors percentage discounts", () => {
    expect(couponDiscountCents(999, { ...base, percent_off: 15 })).toBe(149);
  });

  it("caps fixed discounts at the list price", () => {
    expect(couponDiscountCents(500, { ...base, discount_type: "amount", amount_off_cents: 2000, percent_off: null })).toBe(500);
  });

  it("never returns a negative discount", () => {
    expect(couponDiscountCents(500, { ...base, discount_type: "amount", amount_off_cents: -100 })).toBe(0);
  });
});

describe("couponQuote", () => {
  it("returns the total after the discount", () => {
    expect(couponQuote(10000, base, now)).toEqual({ ok: true, code: "SAVE10", discountCents: 1000, totalCents: 9000 });
  });

  it("refuses an inactive coupon with its state", () => {
    expect(couponQuote(10000, { ...base, status: "paused" }, now)).toEqual({ ok: false, state: "paused" });
  });

  it("has an Arabic refusal for every state", () => {
    for (const state of ["stopped", "paused", "not_started", "expired", "exhausted"] as const) {
      expect(couponRefusal(state)).not.toBe("كود الخصم غير صالح");
    }
  });
});
