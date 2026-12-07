import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { apiErrorResponse, apiRoute, failedApiOperation } from "@/lib/api-error";
import { couponQuote, couponRefusal } from "@/lib/coupons";
import { resolvePurchase, type PurchaseKind } from "@/lib/pricing";
import type { Coupon } from "@/lib/types";

export const dynamic = "force-dynamic";

const KINDS: PurchaseKind[] = ["course", "package", "level", "consultation"];

async function postValidateCoupon(req: Request) {
  const rl = rateLimit(`coupon:${clientIp(req)}`, 15, 60_000);
  if (!rl.ok) return apiErrorResponse(429, "طلبات كثيرة", "coupon");

  const me = await getUserFromCookies({ throwOnError: true });
  if (!me) return apiErrorResponse(401, "تسجيل الدخول مطلوب", "coupon");

  let body: Record<string, unknown> | null;
  try {
    const parsed: unknown = await req.json();
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return apiErrorResponse(400, "بيانات غير صالحة", "coupon");
  }
  if (!body) return apiErrorResponse(400, "بيانات غير صالحة", "coupon");

  const code = String(body.code || "").trim().toUpperCase().slice(0, 40);
  const kind = String(body.kind || "") as PurchaseKind;
  const id = String(body.id || "");
  if (!code) return apiErrorResponse(400, "كود الخصم غير صالح", "coupon");
  if (!KINDS.includes(kind)) return apiErrorResponse(400, "بيانات غير صالحة", "coupon");

  const db = supabaseAdmin();
  const target = await resolvePurchase(db, kind, id);
  if (!target.ok) return apiErrorResponse(404, kind === "consultation" ? "الاستشارة غير متاحة" : "العنصر غير موجود", "coupon");

  const { data: couponRow, error: couponError } = await db.from("coupons").select("*").eq("code", code).maybeSingle();
  if (couponError) return failedApiOperation("/api/coupon/validate", couponError, "coupon");
  if (!couponRow) return apiErrorResponse(400, "كود الخصم غير صالح", "coupon");

  const quote = couponQuote(target.listCents, couponRow as Coupon);
  if (!quote.ok) return apiErrorResponse(400, couponRefusal(quote.state), "coupon");

  return NextResponse.json({
    ok: true,
    code: quote.code,
    listCents: target.listCents,
    discountCents: quote.discountCents,
    totalCents: quote.totalCents,
  });
}

export const POST = apiRoute("/api/coupon/validate", postValidateCoupon, "coupon");
