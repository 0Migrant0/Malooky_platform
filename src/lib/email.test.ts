import { afterEach, describe, expect, it, vi } from "vitest";
import { bookingEmailHtml, escapeHtml, emailConfigured, sendBookingNotification } from "./email";

const input = {
  bookingId: "booking-1",
  name: "<b>A</b>",
  email: "a@example.test",
  whatsapp: "+10000000000",
  typeTitle: "استشارة",
  durationMinutes: 30,
  startsAt: "2026-12-03T15:00:00.000Z",
  priceCents: 5000,
  discountCents: 500,
  totalCents: 4500,
  couponCode: "SAVE",
  note: "note",
};

afterEach(() => vi.unstubAllGlobals());

describe("emailConfigured", () => {
  it("is false without all three values", () => {
    expect(emailConfigured()).toBe(false);
  });
});

describe("bookingEmailHtml", () => {
  it("escapes student-provided text", () => {
    const html = bookingEmailHtml(input);
    expect(html).toContain("&lt;b&gt;A&lt;/b&gt;");
    expect(html).not.toContain("<b>A</b>");
    expect(escapeHtml(`"'&<>`)).toBe("&quot;&#39;&amp;&lt;&gt;");
  });
});

describe("sendBookingNotification", () => {
  it("does not call the provider when unconfigured", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendBookingNotification(input)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts to Resend and swallows provider failures", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "bookings@example.test";
    process.env.ADMIN_NOTIFICATION_EMAIL = "admin@example.test";
    const fetchMock = vi.fn().mockRejectedValue(new Error("network"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendBookingNotification(input)).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith("https://api.resend.com/emails", expect.objectContaining({ method: "POST" }));
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    delete process.env.ADMIN_NOTIFICATION_EMAIL;
  });
});
