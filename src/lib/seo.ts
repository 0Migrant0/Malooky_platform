import type { Metadata, MetadataRoute } from "next";
import { dict, openGraphLocale, pageDescription, pageTitle, translate, type Lang } from "./i18n";
import { localizedPath } from "./locale-path";
import { configuredSiteOrigin } from "./site-origin";

const SITE_LANGS: Lang[] = ["ar", "en", "zh"];
const NOINDEX_PREFIXES = ["/my", "/learn", "/dash", "/consult", "/login", "/signup"];

export function isPrivatePath(path: string): boolean {
  return NOINDEX_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Localized title for the 404 page. Nulls out description, canonical/hreflang,
 * Open Graph, Twitter and robots fields inherited from parent metadata. Next.js
 * adds the single noindex robots tag for the 404 response.
 */
export function notFoundMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "الصفحة غير موجودة")} | ${dict[lang].brand}`,
    description: null,
    alternates: null,
    openGraph: null,
    twitter: null,
    robots: null,
  };
}

/** hreflang map for one bare site path: Arabic at the root, English and Chinese under /en and /zh. */
export function languageAlternates(origin: string, path: string): Record<string, string> {
  return {
    ar: `${origin}${localizedPath("ar", path)}`,
    en: `${origin}${localizedPath("en", path)}`,
    zh: `${origin}${localizedPath("zh", path)}`,
    "x-default": `${origin}${localizedPath("ar", path)}`,
  };
}

export function buildPageMetadata({
  lang,
  path,
  title,
  description,
  origin = configuredSiteOrigin(),
}: {
  lang: Lang;
  path: string;
  title?: string;
  description?: string;
  origin?: string | null;
}): Metadata {
  const siteName = dict[lang].brand;
  const resolvedTitle = title ? `${title} | ${siteName}` : pageTitle(lang, path);
  const resolvedDescription = description?.trim() || pageDescription(lang);
  const canonical = origin ? `${origin}${localizedPath(lang, path)}` : null;

  const metadata: Metadata = {
    title: resolvedTitle,
    description: resolvedDescription,
    openGraph: {
      title: resolvedTitle,
      description: resolvedDescription,
      type: "website",
      locale: openGraphLocale(lang),
      alternateLocale: SITE_LANGS.filter((code) => code !== lang).map(openGraphLocale),
      siteName,
      ...(canonical ? { url: canonical } : {}),
    },
  };

  if (origin && canonical) {
    metadata.alternates = {
      canonical,
      languages: languageAlternates(origin, path),
    };
  }

  if (isPrivatePath(path)) metadata.robots = { index: false, follow: false };

  return metadata;
}

export type SitemapCourse = { slug: string; created_at?: string | null };

/** Public pages in every language, each with hreflang alternates. */
export function buildSitemapEntries(origin: string, courses: SitemapCourse[]): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  const add = (path: string, options: { priority: number; changeFrequency: "weekly" | "monthly"; lastModified?: string }) => {
    for (const lang of SITE_LANGS) {
      entries.push({
        url: `${origin}${localizedPath(lang, path)}`,
        ...(options.lastModified ? { lastModified: options.lastModified } : {}),
        changeFrequency: options.changeFrequency,
        priority: options.priority,
        alternates: { languages: languageAlternates(origin, path) },
      });
    }
  };

  add("/", { priority: 1, changeFrequency: "weekly" });
  add("/courses", { priority: 0.9, changeFrequency: "weekly" });
  add("/donate", { priority: 0.5, changeFrequency: "monthly" });

  for (const course of courses) {
    if (!course.slug) continue;
    add(`/courses/${encodeURIComponent(course.slug)}`, {
      priority: 0.7,
      changeFrequency: "monthly",
      lastModified: course.created_at || undefined,
    });
  }

  return entries;
}

/** Keep private and login-gated pages out of search results. */
export function buildRobots(origin: string | null): MetadataRoute.Robots {
  const privatePrefixes = ["/dash", "/my", "/learn/", "/consult"];
  const disallow = [
    "/api/",
    ...privatePrefixes,
    ...privatePrefixes.flatMap((prefix) => [`/en${prefix}`, `/zh${prefix}`]),
  ];
  const robots: MetadataRoute.Robots = {
    rules: { userAgent: "*", allow: "/", disallow },
  };
  if (origin) robots.sitemap = `${origin}/sitemap.xml`;
  return robots;
}
