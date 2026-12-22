import { headers } from "next/headers";
import type { Lang } from "./i18n";

function parseLang(value: string | null): Lang {
  return value === "en" || value === "zh" ? value : "ar";
}

/** Language of the current request, set by the proxy from the URL prefix. Defaults to Arabic. */
export async function requestLang(): Promise<Lang> {
  try {
    const store = await headers();
    return parseLang(store.get("x-malooky-lang"));
  } catch {
    return "ar";
  }
}

/** Bare site path of the current request (without /en or /zh). Defaults to `/`. */
export async function requestPath(): Promise<string> {
  try {
    const store = await headers();
    const value = store.get("x-malooky-path");
    if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  } catch {
    // Called outside a request scope (for example in unit tests): use the root path.
  }
  return "/";
}
