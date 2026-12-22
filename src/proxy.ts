import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestPath } from "@/lib/locale-path";
import { getDb } from "@/lib/d1/env";
import { decodeSlug } from "@/lib/ui";

const RESOLVED_HEADER = "x-malooky-resolved";
const NOT_FOUND_PATH = "/__not-found__";

/**
 * Next.js 16.4 renders a page-thrown notFound() as a client-only error shell.
 * Rewrite an unknown course/learn slug to an unmatched path so Next.js returns
 * the root not-found page (full server HTML with the site header and footer).
 */
async function isUnknownCoursePage(path: string, request: NextRequest): Promise<boolean> {
  const match = /^\/(courses|learn)\/([^/]+)$/.exec(path);
  if (!match) return false;
  const [, section, rawSlug] = match;
  try {
    const db = await getDb();
    if (section === "learn") {
      const token = request.cookies.get("sb-access-token")?.value || request.cookies.get("sb:token")?.value;
      if (!token) return false; // Let the learn page redirect signed-out visitors to login.
      const session = await db
        .prepare(
          `select s."expires_at" as expires_at
             from "auth_sessions" s join "auth_users" u on u."id" = s."user_id"
            where s."access_token" = ?`,
        )
        .bind(token)
        .first<{ expires_at: string }>();
      if (!session || Date.parse(String(session.expires_at)) <= Date.now()) return false;
    }
    const row = await db
      .prepare(`select "id" from "courses" where "slug" = ? and "is_published" = 1 limit 1`)
      .bind(decodeSlug(rawSlug))
      .first<{ id: string }>();
    return !row;
  } catch {
    // If the lookup fails, let the page handle the request as before.
    return false;
  }
}

/**
 * Server-rendered language URLs:
 * - `/en/...` and `/zh/...` rewrite to the same page and pass the language in headers.
 * - `/ar` and `/ar/...` redirect to the canonical root URL.
 * - root URLs render Arabic.
 */
export async function proxy(request: NextRequest) {
  // A rewrite can pass through the proxy again; keep the decision of the first pass.
  if (request.headers.get(RESOLVED_HEADER) === "1") {
    return NextResponse.next({ request: { headers: new Headers(request.headers) } });
  }

  const resolved = resolveRequestPath(request.nextUrl.pathname);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-malooky-lang", resolved.lang);
  requestHeaders.set("x-malooky-path", resolved.path);
  requestHeaders.set(RESOLVED_HEADER, "1");

  if (resolved.action === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = resolved.path;
    return NextResponse.redirect(url, 308);
  }

  const unknownPage = await isUnknownCoursePage(resolved.path, request);
  if (unknownPage) {
    const url = request.nextUrl.clone();
    url.pathname = NOT_FOUND_PATH;
    const response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    response.headers.set("Content-Language", resolved.lang);
    return response;
  }

  if (resolved.action === "rewrite") {
    const url = request.nextUrl.clone();
    url.pathname = resolved.path;
    const response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    response.headers.set("Content-Language", resolved.lang);
    return response;
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Language", resolved.lang);
  return response;
}

export const config = {
  // Page routes only: skip API routes, Next assets, and files with an extension (sitemap.xml, images…).
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
