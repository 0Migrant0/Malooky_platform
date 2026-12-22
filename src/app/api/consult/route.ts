import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { apiErrorResponse, apiRoute, failedApiOperation } from "@/lib/api-error";
import { couponQuote, couponRefusal, couponReasonMessage } from "@/lib/coupons";
import { slotAvailability, formatSlotDateTime } from "@/lib/consultations";
import { expirePendingBookings } from "@/lib/booking-expiry";
import { sendBookingNotification } from "@/lib/email";
import type { ConsultationSlot, ConsultationType, Coupon } from "@/lib/types";

export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;

async function rollback(db: ReturnType<typeof supabaseAdmin>, slotId: string, bookingId: string | null, couponCode: string | null) {
  if (bookingId) await db.from("consultation_bookings").delete().eq("id", bookingId).then(() => undefined, () => undefined);
  if (couponCode && bookingId) {
    await db.rpc("release_coupon", { p_code: couponCode, p_kind: "consultation", p_order_id: bookingId }).then(() => undefined, () => undefined);
  }
  await db.from("consultation_slots").update({ status: "open" }).eq("id", slotId).then(() => undefined, () => undefined);
}

async function postConsult(req: Request) {
  const rl = rateLimit(`consult:${clientIp(req)}`, 5, 60_000);
  if (!rl.ok) return apiErrorResponse(429, "طلبات كثيرة، انتظر قليلاً", "booking");

  const me = await getUserFromCookies({ throwOnError: true });
  if (!me) return apiErrorResponse(401, "تسجيل الدخول مطلوب", "booking");

  let body: Record<string, unknown> | null;
  try {
    const parsed: unknown = await req.json();
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return apiErrorResponse(400, "بيانات الاستشارة غير صالحة", "booking");
  }
  if (!body) return apiErrorResponse(400, "بيانات الاستشارة غير صالحة", "booking");

  const slotId = String(body.slotId || "");
  const name = String(body.name || "").trim().slice(0, 120);
  const email = String(body.email || me.email || "").trim().toLowerCase().slice(0, 160);
  const whatsapp = String(body.whatsapp || "").trim().slice(0, 40);
  const note = String(body.note || "").trim().slice(0, 2000) || null;
  const couponCode = String(body.couponCode || "").trim().toUpperCase().slice(0, 40) || null;

  if (!slotId || !name || !email || !whatsapp) {
    return apiErrorResponse(400, "بيانات الاستشارة غير صالحة", "booking");
  }

  const db = supabaseAdmin();
  // Free slots held by a pending booking older than 3 hours before checking this one.
  await expirePendingBookings(db);

  const { data: slotRow, error: slotError } = await db.from("consultation_slots").select("*").eq("id", slotId).maybeSingle();
  if (slotError) return failedApiOperation("/api/consult", slotError, "booking");
  if (!slotRow) return apiErrorResponse(404, "الموعد غير موجود", "booking");
  const slot = slotRow as ConsultationSlot;
  if (slotAvailability(slot) !== "open") return apiErrorResponse(409, "الموعد لم يعد متاحاً", "booking");

  const { data: typeRow, error: typeError } = await db.from("consultation_types").select("*").eq("id", slot.type_id).maybeSingle();
  if (typeError) return failedApiOperation("/api/consult", typeError, "booking");
  const type = typeRow as ConsultationType | null;
  if (!type || !type.is_active) return apiErrorResponse(404, "الاستشارة غير متاحة", "booking");

  const listCents = Math.max(0, Number(type.price_cents || 0));
  let coupon: Coupon | null = null;
  let discountCents = 0;
  let totalCents = listCents;

  if (couponCode) {
    const { data: couponRow, error: couponError } = await db.from("coupons").select("*").eq("code", couponCode).maybeSingle();
    if (couponError) return failedApiOperation("/api/consult", couponError, "booking");
    if (!couponRow) return apiErrorResponse(400, "كود الخصم غير صالح", "booking");
    coupon = couponRow as Coupon;
    const quote = couponQuote(listCents, coupon);
    if (!quote.ok) return apiErrorResponse(400, couponRefusal(quote.state), "booking");
    discountCents = quote.discountCents;
    totalCents = quote.totalCents;
  }

  // Lock the slot first: the conditional update is what prevents double booking.
  const { data: locked, error: lockError } = await db
    .from("consultation_slots")
    .update({ status: "booked" })
    .eq("id", slotId)
    .eq("status", "open")
    .select();
  if (lockError) return failedApiOperation("/api/consult", lockError, "booking");
  if (!locked || !(locked as Row[]).length) return apiErrorResponse(409, "الموعد لم يعد متاحاً", "booking");

  const bookingId = crypto.randomUUID();

  if (coupon) {
    const { data: reserved, error: reserveError } = await db.rpc("reserve_coupon", {
      p_code: coupon.code,
      p_kind: "consultation",
      p_order_id: bookingId,
      p_user_id: me.id,
      p_list_cents: listCents,
    });
    if (reserveError) {
      await rollback(db, slotId, null, null);
      return failedApiOperation("/api/consult", reserveError, "booking");
    }
    const outcome = (reserved || {}) as Row;
    if (!outcome.ok) {
      await rollback(db, slotId, null, null);
      const state = typeof outcome.reason === "string" ? outcome.reason : "invalid";
      const message = state === "duplicate" ? "كود الخصم مستخدم لهذا الطلب" : couponReasonMessage(state);
      return apiErrorResponse(409, message, "booking");
    }
    discountCents = Number(outcome.discountCents || discountCents);
    totalCents = Number(outcome.totalCents ?? totalCents);
  }

  const { data: inserted, error: insertError } = await db.from("consultation_bookings").insert({
    id: bookingId,
    slot_id: slotId,
    type_id: type.id,
    user_id: me.id,
    name,
    email,
    whatsapp,
    note,
    list_amount_cents: listCents,
    discount_cents: discountCents,
    amount_cents: totalCents,
    coupon_code: coupon?.code || null,
    status: "pending",
  }).select().maybeSingle();

  if (insertError || !inserted) {
    // 23505 here is the partial unique index on active slot bookings: another
    // active booking already owns the slot. Keep the slot claimed and return the
    // coupon reservation; a generic failure instead rolls the whole claim back.
    const code = insertError && typeof insertError === "object" ? (insertError as { code?: unknown }).code : null;
    if (code === "23505") {
      if (coupon) {
        await db.rpc("release_coupon", { p_code: coupon.code, p_kind: "consultation", p_order_id: bookingId }).then(() => undefined, () => undefined);
      }
      return apiErrorResponse(409, "الموعد لم يعد متاحاً", "booking");
    }
    await rollback(db, slotId, bookingId, coupon?.code || null);
    return failedApiOperation("/api/consult", insertError || new Error("booking insert returned no row"), "booking");
  }

  // Best effort: a mail failure never cancels a booked slot.
  await sendBookingNotification({
    bookingId,
    name,
    email,
    whatsapp,
    typeTitle: type.title_ar,
    durationMinutes: type.duration_minutes,
    startsAt: slot.starts_at,
    priceCents: listCents,
    discountCents,
    totalCents,
    couponCode: coupon?.code || null,
    note,
  });

  return NextResponse.json({
    ok: true,
    booking: {
      id: bookingId,
      status: "pending",
      startsAt: slot.starts_at,
      startsAtLabel: formatSlotDateTime(slot.starts_at),
      listCents,
      discountCents,
      totalCents,
    },
  });
}

export const POST = apiRoute("/api/consult", postConsult, "booking");
