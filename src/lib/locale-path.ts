import type { Lang } from "./i18n";

/** Arabic lives on the root URLs; English and Chinese live under /en and /zh. */
export const PREFIXED_LANGS = ["en", "zh"] as const;

/**
 * Remove a leading /en or /zh segment and return the bare site path.
 * `/en/courses` → `/courses`, `/en` → `/`, `/courses` → `/courses`.
 */
export function stripLangPrefix(pathname: string): string {
  const match = /^\/(en|zh)(?=\/|$)/.exec(pathname);
  if (!match) return pathname || "/";
  const rest = pathname.slice(match[0].length);
  return rest === "" ? "/" : rest;
}

/** Build the public URL for a bare site path in the given language. Query and hash are kept. */
export function localizedPath(lang: Lang, target: string): string {
  if (!target.startsWith("/") || target.startsWith("//")) return target;
  const match = /^([^?#]*)(.*)$/.exec(target);
  const pathname = match?.[1] || "/";
  const rest = match?.[2] || "";
  if (lang === "ar") return target;
  const bare = stripLangPrefix(pathname);
  return (bare === "/" ? `/${lang}` : `/${lang}${bare}`) + rest;
}

export type LocaleResolution = {
  action: "pass" | "rewrite" | "redirect";
  lang: Lang;
  path: string;
};

/**
 * Interpret an incoming public pathname:
 * - `/en/...` and `/zh/...` are rewritten to the bare path with that language.
 * - `/ar` and `/ar/...` redirect to the canonical root path.
 * - everything else is rendered as Arabic on the bare path.
 */
export function resolveRequestPath(pathname: string): LocaleResolution {
  const match = /^\/(en|zh|ar)(?=\/|$)/.exec(pathname || "/");
  if (!match) return { action: "pass", lang: "ar", path: pathname || "/" };
  const lang = match[1] as Lang;
  const rest = pathname.slice(match[0].length);
  const path = rest === "" ? "/" : rest;
  if (lang === "ar") return { action: "redirect", lang, path };
  return { action: "rewrite", lang, path };
}
