import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api-error";
import { supabaseAdminAuth } from "@/lib/supabase";

export const dynamic = "force-dynamic";

async function postLogout() {
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    const accessToken = store.get("sb-access-token")?.value || store.get("sb:token")?.value || null;
    const refreshToken = store.get("sb-refresh-token")?.value || null;
    if (accessToken || refreshToken) {
      // Delete the session row first: a copied cookie must stop working even if the browser keeps it.
      await supabaseAdminAuth().auth.endSession({ access_token: accessToken, refresh_token: refreshToken });
    }
  } catch {
    // Always clear the cookies, even when the session store is unavailable.
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set("sb-access-token", "", { path: "/", maxAge: 0 });
  response.cookies.set("sb-refresh-token", "", { path: "/", maxAge: 0 });
  return response;
}

export const POST = apiRoute("/api/auth/logout", postLogout);
