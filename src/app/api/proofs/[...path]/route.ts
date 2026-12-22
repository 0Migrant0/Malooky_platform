import { NextResponse } from "next/server";
import { getUserFromCookies } from "@/lib/supabase";
import { getFiles } from "@/lib/d1/env";
import { proofKey } from "@/lib/d1/storage";

export const dynamic = "force-dynamic";

/** يقدّم صورة إثبات التحويل من R2 — للأدمن فقط (الحاوية خاصة). */
export async function GET(_req: Request, context: { params: Promise<{ path: string[] }> }) {
  const me = await getUserFromCookies();
  if (!me || me.role !== "admin") {
    return NextResponse.json({ error: "صلاحيات غير كافية" }, { status: 403 });
  }
  const { path } = await context.params;
  const relative = decodeURIComponent(path.join("/"));
  if (!relative || relative.includes("..")) {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }
  try {
    const files = await getFiles();
    const object = await files.get(proofKey("manual-proofs", relative));
    if (!object) {
      // Demo payment requests point to generated receipt placeholders instead of uploaded files.
      if (/^demo-proof-[a-z0-9-]+\.svg$/i.test(relative)) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" fill="#f5f2ed"/><rect x="24" y="24" width="592" height="352" rx="16" fill="#ffffff" stroke="#d5d1ce"/><text x="320" y="92" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" fill="#111111">Transfer Receipt</text><text x="320" y="132" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" fill="#625d5b">إيصال تحويل تجريبي — Demo</text><line x1="70" y1="168" x2="570" y2="168" stroke="#e8e4df"/><text x="320" y="218" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" fill="#252322">Demo proof file for payment request review</text><text x="320" y="252" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" fill="#88817e">${relative}</text><circle cx="320" cy="312" r="30" fill="#1b7f4b"/><path d="M305 312l11 11 20-24" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        return new Response(svg, {
          headers: {
            "content-type": "image/svg+xml; charset=utf-8",
            "cache-control": "private, max-age=60",
          },
        });
      }
      return NextResponse.json({ error: "غير موجود" }, { status: 404 });
    }
    return new Response(object.body, {
      headers: {
        "content-type": object.httpMetadata?.contentType || "application/octet-stream",
        "cache-control": "private, max-age=60",
      },
    });
  } catch {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }
}
