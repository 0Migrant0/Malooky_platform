import { describe, expect, it } from "vitest";
import { localizedPath, resolveRequestPath, stripLangPrefix } from "./locale-path";

describe("language path helpers", () => {
  it("strips only a leading /en or /zh segment", () => {
    expect(stripLangPrefix("/en")).toBe("/");
    expect(stripLangPrefix("/en/")).toBe("/");
    expect(stripLangPrefix("/en/courses")).toBe("/courses");
    expect(stripLangPrefix("/zh/courses/first")).toBe("/courses/first");
    expect(stripLangPrefix("/courses")).toBe("/courses");
    expect(stripLangPrefix("/english")).toBe("/english");
    expect(stripLangPrefix("/")).toBe("/");
  });

  it("builds localized URLs for each language and keeps query and hash", () => {
    expect(localizedPath("ar", "/")).toBe("/");
    expect(localizedPath("ar", "/courses")).toBe("/courses");
    expect(localizedPath("en", "/")).toBe("/en");
    expect(localizedPath("en", "/courses")).toBe("/en/courses");
    expect(localizedPath("zh", "/my?checkout=success")).toBe("/zh/my?checkout=success");
    expect(localizedPath("en", "/courses/first#top")).toBe("/en/courses/first#top");
    expect(localizedPath("en", "https://example.test")).toBe("https://example.test");
  });

  it("does not add a second prefix to an already localized path", () => {
    expect(localizedPath("en", "/en/courses")).toBe("/en/courses");
    expect(localizedPath("zh", "/zh/courses")).toBe("/zh/courses");
  });

  it("resolves prefixed requests to rewrites, Arabic-prefixed requests to redirects, and root paths to Arabic", () => {
    expect(resolveRequestPath("/en")).toEqual({ action: "rewrite", lang: "en", path: "/" });
    expect(resolveRequestPath("/en/courses")).toEqual({ action: "rewrite", lang: "en", path: "/courses" });
    expect(resolveRequestPath("/zh/courses/first")).toEqual({ action: "rewrite", lang: "zh", path: "/courses/first" });
    expect(resolveRequestPath("/ar")).toEqual({ action: "redirect", lang: "ar", path: "/" });
    expect(resolveRequestPath("/ar/courses")).toEqual({ action: "redirect", lang: "ar", path: "/courses" });
    expect(resolveRequestPath("/courses")).toEqual({ action: "pass", lang: "ar", path: "/courses" });
    expect(resolveRequestPath("/english")).toEqual({ action: "pass", lang: "ar", path: "/english" });
  });
});
