import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { apiErrorResponse, apiRoute, failedApiOperation } from "@/lib/api-error";
import { couponQuote, couponRefusal, couponReasonMessage } from "@/lib/coupons";
import { resolvePurchase, type PurchaseKind } from "@/lib/pricing";
import type { Coupon } from "@/lib/types";

export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;

async function postManualOrder(req: Request) {
  const rl = rateLimit(`manual:${clientIp(req)}`, 6, 60_000);
  if (!rl.ok) return apiErrorResponse(429, "طلبات كثيرة", "manual-order");

  const me = await getUserFromCookies({ throwOnError: true });
  if (!me) return apiErrorResponse(401, "تسجيل الدخول مطلوب", "manual-order");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return apiErrorResponse(400, "الحقول والإثبات مطلوبة", "manual-order");
  }
  const courseId = String(form.get("courseId") || "");
  const packageId = String(form.get("packageId") || "");
  const levelId = String(form.get("levelId") || "");
  const whatsapp = String(form.get("whatsapp") || "").trim().slice(0, 40);
  const fullName = String(form.get("fullName") || "").trim().slice(0, 120);
  const email = String(form.get("email") || me.email || "").trim().toLowerCase().slice(0, 160);
  const couponCode = String(form.get("couponCode") || "").trim().toUpperCase().slice(0, 40) || null;
  const proofValue = form.get("proof");
  const proof = proofValue instanceof File ? proofValue : null;

  if (!whatsapp || !proof || !email) {
    return apiErrorResponse(400, "الحقول والإثبات مطلوبة", "manual-order");
  }
  if (proof.size > 8 * 1024 * 1024) {
    return apiErrorResponse(400, "حجم الصورة كبير (الحد 8MB)", "manual-order");
  }

  const kind: PurchaseKind | null = courseId ? "course" : packageId ? "package" : levelId ? "level" : null;
  const targetId = courseId || packageId || levelId;
  if (!kind) return apiErrorResponse(400, "الحقول والإثبات مطلوبة", "manual-order");

  const db = supabaseAdmin();
  const target = await resolvePurchase(db, kind, targetId);
  if (!target.ok) {
    return apiErrorResponse(404, kind === "course" ? "الكورس غير موجود" : kind === "package" ? "الباقة غير موجودة" : "المستوى غير موجود", "manual-order");
  }

  const listCents = target.listCents;
  let coupon: Coupon | null = null;
  let discountCents = 0;
  let totalCents = listCents;

  if (couponCode) {
    const { data: couponRow, error: couponError } = await db.from("coupons").select("*").eq("code", couponCode).maybeSingle();
    if (couponError) return failedApiOperation("/api/manual-order", couponError, "manual-order");
    if (!couponRow) return apiErrorResponse(400, "كود الخصم غير صالح", "manual-order");
    coupon = couponRow as Coupon;
    const quote = couponQuote(listCents, coupon);
    if (!quote.ok) return apiErrorResponse(400, couponRefusal(quote.state), "manual-order");
    discountCents = quote.discountCents;
    totalCents = quote.totalCents;
  }

  // Store the proof in a private bucket first; the order references its path, not a public URL.
  const ext = (proof.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `proofs/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const buf = Buffer.from(await proof.arrayBuffer());
  const { error: upErr } = await db.storage
    .from("manual-proofs")
    .upload(path, buf, { contentType: proof.type || "image/jpeg" });
  if (upErr) return failedApiOperation("/api/manual-order", upErr, "manual-order");

  const orderId = crypto.randomUUID();
  const { data: inserted, error } = await db.from("manual_orders").insert({
    id: orderId,
    user_id: me.id,
    email,
    full_name: fullName || null,
    package_id: packageId || null,
    course_id: courseId || null,
    level_id: levelId || null,
    list_amount: listCents,
    discount_cents: discountCents,
    amount: totalCents,
    coupon_code: coupon?.code || null,
    proof_url: path,
    whatsapp,
    status: "pending",
  }).select().maybeSingle();

  if (error || !inserted) {
    await db.storage.from("manual-proofs").remove([path]).catch(() => undefined);
    return failedApiOperation("/api/manual-order", error || new Error("order insert returned no row"), "manual-order");
  }

  if (coupon) {
    const { data: reserved, error: reserveError } = await db.rpc("reserve_coupon", {
      p_code: coupon.code,
      p_kind: kind,
      p_order_id: orderId,
      p_user_id: me.id,
      p_list_cents: listCents,
    });
    const outcome = (reserved || {}) as Row;
    if (reserveError || !outcome.ok) {
      await db.from("manual_orders").delete().eq("id", orderId);
      await db.storage.from("manual-proofs").remove([path]).catch(() => undefined);
      if (reserveError) return failedApiOperation("/api/manual-order", reserveError, "manual-order");
      const reason = typeof outcome.reason === "string" ? outcome.reason : "invalid";
      return apiErrorResponse(409, reason === "duplicate" ? "كود الخصم مستخدم لهذا الطلب" : couponReasonMessage(reason), "manual-order");
    }
    discountCents = Number(outcome.discountCents || discountCents);
    totalCents = Number(outcome.totalCents ?? totalCents);
  }

  return NextResponse.json({
    ok: true,
    orderId,
    listAmountCents: listCents,
    discountCents,
    amountCents: totalCents,
    product: target.label,
  });
}

export const POST = apiRoute("/api/manual-order", postManualOrder, "manual-order");
