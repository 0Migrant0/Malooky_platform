import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

function source(relativePath: string): string {
  return readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), "utf8");
}

describe("retired product surfaces", () => {
  it("removes VIP Live from navigation and footer links", () => {
    expect(source("../components/SiteHeader.tsx")).not.toContain('href="/vip"');
    expect(source("../components/SiteFooter.tsx")).not.toContain('href="/vip"');
  });

  it("removes the VIP promotion and database dependency from the homepage", () => {
    const page = source("../app/(site)/(home)/page.tsx");
    const homePage = source("../components/LocalizedHomePage.tsx");
    const homeContent = source("../components/LocalizedHomeContent.tsx");

    expect(page).not.toContain("vip_config");
    expect(homePage).not.toContain("vip");
    expect(homeContent).not.toContain("vip");
    expect(homeContent).not.toContain("/vip");
  });

  it("removes the VIP activation tab and query from the admin UI", () => {
    const page = source("../app/(site)/dash/page.tsx");
    const dashboard = source("../components/LocalizedDashboard.tsx");

    expect(page).not.toContain("vip_config");
    expect(page).not.toContain("vip:");
    expect(dashboard).not.toContain('vip: "دورة VIP"');
    expect(dashboard).not.toContain("VipTab");
  });

  it("offers consultation booking instead of the private-lesson WhatsApp link", () => {
    const page = source("../app/(site)/consult/page.tsx");
    const booking = source("../app/(site)/consult/ConsultBooking.tsx");

    expect(page).toContain("consultation_slots");
    expect(page).toContain('localizedPath(await requestLang(), "/login?next=/consult")');
    expect(page).toContain("ConsultBooking");
    expect(page).not.toContain("buildTrainerWhatsAppUrl");
    expect(page).not.toContain("<form");

    expect(booking).toContain('fetch("/api/consult"');
    expect(booking).toContain('fetch("/api/coupon/validate"');
    expect(booking).toContain("يجب أن يكون رقم الهاتف فعّالاً على واتساب");
    expect(booking).not.toContain("درس خاص");
  });

  it("labels the navigation entry as consultations", () => {
    expect(source("../components/SiteFooter.tsx")).toContain('source="استشارات"');
  });
});
