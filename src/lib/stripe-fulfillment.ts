import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabase";

export type FulfillmentResult = { ok: true } | { ok: false; status: number; error: string };

const FAILED = "حدث خطأ، حاول مرة أخرى";

type AccessRow = { id: string; source?: string };

type PaidPayment = {
  referenceId: string;
  metadata: Record<string, string>;
  amountCents: number;
  customerName?: string | null;
  customerEmail?: string | null;
};

/**
 * يمنح وصولاً كاملاً لكورس (level_id = null) بدون تكرار الصفوف.
 * الصفوف القديمة تُحدَّث إلى purchase، والصف الجديد يأخذ معرّفاً ثابتاً حتى
 * يكون تكرار التأكيد أو اجتماع الـ webhook مع التأكيد idempotent.
 */
async function grantCoursePurchases(
  db: ReturnType<typeof supabaseAdmin>,
  userId: string,
  courseIds: string[],
): Promise<FulfillmentResult | null> {
  for (const courseId of courseIds) {
    const { data: existingRows, error: findError } = await db
      .from("access")
      .select("id,source")
      .eq("user_id", userId)
      .eq("course_id", courseId)
      .is("level_id", null)
      .limit(1);
    if (findError) return { ok: false, status: 500, error: FAILED };
    const existing = Array.isArray(existingRows) ? (existingRows[0] as AccessRow | undefined) : undefined;
    if (existing) {
      if (existing.source === "purchase") continue;
      const { error: updateError } = await db.from("access").update({ source: "purchase" }).eq("id", existing.id);
      if (updateError) return { ok: false, status: 500, error: FAILED };
      continue;
    }
    const { error: accessError } = await db.from("access").upsert(
      {
        id: `stripe-course:${userId}:${courseId}`,
        user_id: userId,
        course_id: courseId,
        level_id: null,
        source: "purchase",
      },
      { onConflict: "id" },
    );
    if (accessError) return { ok: false, status: 500, error: FAILED };
  }
  return null;
}

async function fulfillPaid(payment: PaidPayment): Promise<FulfillmentResult> {
  const metadata = payment.metadata;
  const db = supabaseAdmin();

  if (metadata.kind === "donation") {
    if (!payment.referenceId) return { ok: false, status: 500, error: FAILED };
    const { error } = await db.from("donations").upsert(
      {
        id: `stripe-donation:${payment.referenceId}`,
        name: metadata.name || payment.customerName || null,
        email: metadata.email || payment.customerEmail || null,
        amount_cents: payment.amountCents || 0,
        source: "stripe",
      },
      { onConflict: "id" },
    );
    if (error) return { ok: false, status: 500, error: FAILED };
    return { ok: true };
  }

  if (metadata.kind === "course" && metadata.userId && metadata.courseId) {
    const { data: course, error } = await db
      .from("courses")
      .select("id")
      .eq("id", metadata.courseId)
      .eq("is_published", true)
      .maybeSingle();
    if (error) return { ok: false, status: 500, error: FAILED };
    if (!course) return { ok: false, status: 404, error: "الكورس غير موجود" };
    const failed = await grantCoursePurchases(db, metadata.userId, [metadata.courseId]);
    if (failed) return failed;
    return { ok: true };
  }

  if (metadata.kind === "package" && metadata.userId && metadata.packageId) {
    const { data: pkg, error } = await db
      .from("packages")
      .select("course_ids,all_courses")
      .eq("id", metadata.packageId)
      .maybeSingle();
    if (error) return { ok: false, status: 500, error: FAILED };
    if (!pkg) return { ok: false, status: 404, error: "الباقة غير موجودة" };

    let courseIds: string[];
    if (pkg.all_courses || !pkg.course_ids) {
      const { data: courses, error: coursesError } = await db.from("courses").select("id").eq("is_published", true);
      if (coursesError) return { ok: false, status: 500, error: FAILED };
      courseIds = (courses || []).map((course: { id: string }) => course.id);
    } else {
      courseIds = pkg.course_ids as string[];
    }

    if (courseIds.length > 0) {
      const failed = await grantCoursePurchases(db, metadata.userId, courseIds);
      if (failed) return failed;
    }
    return { ok: true };
  }

  return { ok: true };
}

/**
 * يمنح الوصول بعد دفع ناجح. يُستخدم من الـ webhook ومن مسار التأكيد بعد عودة Stripe،
 * وتكراره لا يضيف صفوف وصول جديدة.
 */
export async function fulfillPaidCheckout(session: Stripe.Checkout.Session): Promise<FulfillmentResult> {
  return fulfillPaid({
    referenceId: session.id || "",
    metadata: (session.metadata || {}) as Record<string, string>,
    amountCents: session.amount_total || 0,
    customerName: session.customer_details?.name,
    customerEmail: session.customer_details?.email,
  });
}
