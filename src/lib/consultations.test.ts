import { describe, expect, it } from "vitest";
import { durationLabel, formatSlotDateTime, slotAvailability } from "./consultations";

const now = new Date("2026-12-02T12:00:00.000Z");
const future = "2026-12-03T15:00:00.000Z";

describe("slotAvailability", () => {
  it("only opens future open slots", () => {
    expect(slotAvailability({ status: "open", starts_at: future }, now)).toBe("open");
    expect(slotAvailability({ status: "booked", starts_at: future }, now)).toBe("booked");
    expect(slotAvailability({ status: "closed", starts_at: future }, now)).toBe("closed");
    expect(slotAvailability({ status: "open", starts_at: "2026-12-01T15:00:00.000Z" }, now)).toBe("past");
    expect(slotAvailability({ status: "open", starts_at: "not-a-date" }, now)).toBe("closed");
  });
});

describe("formatting", () => {
  it("formats 90 minutes as hours and minutes", () => {
    expect(durationLabel(90, "en")).toBe("1h 30m");
    expect(durationLabel(30, "en")).toBe("30m");
  });

  it("formats a slot in the configured time zone", () => {
    const previous = process.env.NEXT_PUBLIC_TIMEZONE;
    process.env.NEXT_PUBLIC_TIMEZONE = "UTC";
    expect(formatSlotDateTime(future, "en")).toContain("Dec 3, 2026");
    process.env.NEXT_PUBLIC_TIMEZONE = previous;
  });
});
