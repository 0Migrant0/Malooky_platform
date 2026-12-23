export function configuredSiteOrigin(value: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string | null {
  if (!value?.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function firstHeaderValue(value: string | null): string {
  return (value || "").split(",")[0]?.trim() || "";
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === "localhost" || host === "[::1]" || host === "::1" || host === "0.0.0.0" || host.startsWith("127.");
  } catch {
    return false;
  }
}

/** Origin of the incoming request, honoring proxy headers (Cloudflare/OpenNext). */
export function requestOrigin(req: Request): string | null {
  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return null;
  }
  const host =
    firstHeaderValue(req.headers.get("x-forwarded-host")) ||
    firstHeaderValue(req.headers.get("host")) ||
    url.host;
  const proto = firstHeaderValue(req.headers.get("x-forwarded-proto")) || url.protocol.replace(/:$/, "");
  if (!host) return null;
  return configuredSiteOrigin(`${proto}://${host}`);
}

/**
 * Origin for links that return the browser from an external payment page (Stripe
 * success/cancel URLs and confirm redirects). A public request origin wins over
 * the configured origin, so a deployment built with a local NEXT_PUBLIC_SITE_URL
 * (for example http://127.0.0.1:3000) returns users to the site they paid on.
 * Local requests keep using the configured origin.
 */
export function paymentReturnOrigin(req: Request): string | null {
  const fromRequest = requestOrigin(req);
  if (fromRequest && !isLoopbackOrigin(fromRequest)) return fromRequest;
  return configuredSiteOrigin();
}
