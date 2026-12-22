import { describe, expect, it } from "vitest";
import { buildPageMetadata, buildRobots, buildSitemapEntries, languageAlternates } from "./seo";

const origin = "https://malooky.example";

const languages = {
  ar: "https://malooky.example/courses",
  en: "https://malooky.example/en/courses",
  zh: "https://malooky.example/zh/courses",
  "x-default": "https://malooky.example/courses",
};

describe("page metadata per language", () => {
  it("renders Arabic at the root with hreflang links for all three languages", () => {
    const metadata = buildPageMetadata({ lang: "ar", path: "/courses", origin });
    expect(metadata.title).toBe("الكورسات | ملوكي");
    expect(metadata.alternates).toEqual({ canonical: "https://malooky.example/courses", languages });
    expect(metadata.openGraph).toMatchObject({ locale: "ar_AR", url: "https://malooky.example/courses" });
  });

  it("gives English and Chinese their own title, description, canonical, and Open Graph locale", () => {
    const en = buildPageMetadata({ lang: "en", path: "/courses", origin });
    expect(en.title).toBe("Courses | Malooky");
    expect(en.description).toMatch(/Arabic calligraffiti/i);
    expect(en.alternates).toEqual({ canonical: "https://malooky.example/en/courses", languages });
    expect(en.openGraph).toMatchObject({ locale: "en_US", alternateLocale: ["ar_AR", "zh_CN"] });

    const zh = buildPageMetadata({ lang: "zh", path: "/courses", origin });
    expect(zh.title).toBe("课程 | 马卢基");
    expect(zh.alternates).toEqual({ canonical: "https://malooky.example/zh/courses", languages });
    expect(zh.openGraph).toMatchObject({ locale: "zh_CN" });
  });

  it("uses a localized course title and description when provided", () => {
    const metadata = buildPageMetadata({ lang: "en", path: "/courses/first", title: "First course", description: "Learn letters", origin });
    expect(metadata.title).toBe("First course | Malooky");
    expect(metadata.description).toBe("Learn letters");
    expect(metadata.alternates).toMatchObject({ canonical: "https://malooky.example/en/courses/first" });
  });

  it("omits canonical and hreflang when the site origin is not configured", () => {
    const metadata = buildPageMetadata({ lang: "en", path: "/", origin: null });
    expect(metadata.alternates).toBeUndefined();
    expect((metadata.openGraph as { url?: string }).url).toBeUndefined();
  });

  it("marks login-gated and account pages as noindex", () => {
    for (const path of ["/my", "/learn/first", "/dash", "/consult", "/login", "/signup"]) {
      expect(buildPageMetadata({ lang: "en", path, origin }).robots).toEqual({ index: false, follow: false });
    }
    expect(buildPageMetadata({ lang: "en", path: "/courses", origin }).robots).toBeUndefined();
  });

  it("maps one bare path to the three language URLs", () => {
    expect(languageAlternates(origin, "/")).toEqual({
      ar: "https://malooky.example/",
      en: "https://malooky.example/en",
      zh: "https://malooky.example/zh",
      "x-default": "https://malooky.example/",
    });
  });
});

describe("sitemap entries", () => {
  it("lists public pages in every language with hreflang alternates and published courses", () => {
    const entries = buildSitemapEntries(origin, [{ slug: "first", created_at: "2026-12-01T00:00:00.000Z" }]);
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain("https://malooky.example/");
    expect(urls).toContain("https://malooky.example/en/courses");
    expect(urls).toContain("https://malooky.example/zh/donate");
    expect(urls).toContain("https://malooky.example/en/courses/first");
    expect(urls).toContain("https://malooky.example/zh/courses/first");
    expect(entries).toHaveLength(12);
    expect(entries.every((entry) => entry.alternates?.languages?.en)).toBe(true);

    const course = entries.find((entry) => entry.url === "https://malooky.example/zh/courses/first");
    expect(course?.lastModified).toBe("2026-12-01T00:00:00.000Z");
    expect(course?.alternates?.languages).toEqual({
      ar: "https://malooky.example/courses/first",
      en: "https://malooky.example/en/courses/first",
      zh: "https://malooky.example/zh/courses/first",
      "x-default": "https://malooky.example/courses/first",
    });
  });

  it("does not list private, login, or signup pages", () => {
    const urls = buildSitemapEntries(origin, []).map((entry) => entry.url);
    for (const path of ["/login", "/signup", "/my", "/dash", "/consult", "/learn"]) {
      expect(urls.some((url) => url.includes(path))).toBe(false);
    }
  });
});

describe("robots file", () => {
  it("allows public pages, blocks private pages in all languages, and points to the sitemap", () => {
    const robots = buildRobots(origin);
    const rules = robots.rules as { userAgent?: string; allow?: string; disallow?: string[] };
    expect(rules).toMatchObject({ userAgent: "*", allow: "/" });
    expect(rules.disallow).toEqual(expect.arrayContaining(["/api/", "/dash", "/en/dash", "/zh/dash", "/en/my", "/zh/learn/", "/en/consult"]));
    expect(robots.sitemap).toBe("https://malooky.example/sitemap.xml");
  });

  it("omits the sitemap line when the site origin is missing", () => {
    expect(buildRobots(null).sitemap).toBeUndefined();
  });
});
