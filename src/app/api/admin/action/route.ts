import { NextResponse } from "next/server";
import { supabaseAdmin, type ResolvedSession } from "@/lib/supabase";
import { slugify } from "@/lib/ui";
import { captureAdminAuditContext, writeAdminAuditLog } from "@/lib/admin-audit";
import { withSession } from "@/lib/auth-session";
import { apiErrorResponse, apiRoute, failedApiOperation, logApiError, unexpectedApiError } from "@/lib/api-error";
import { decodeVideoRef, encodeVideoRef } from "@/lib/video";

export const dynamic = "force-dynamic";

/**
 * نقطة إجراءات الأدمن — كل طلب يتحقق من دور admin قبل التنفيذ.
 * (بديل عملي عن إنشاء عشرات ملفات API — نفس النمط، حماية موحدة.)
 */
async function postAdminAction(req: Request, session: ResolvedSession) {
  const me = session.user;
  if (!me || me.role !== "admin") {
    return apiErrorResponse(403, "صلاحيات غير كافية");
  }

  let body: Record<string, unknown> | null;
  try {
    const parsed: unknown = await req.json();
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return apiErrorResponse(400, "بيانات الإجراء غير صالحة");
  }
  if (!body) return apiErrorResponse(400, "بيانات الإجراء غير صالحة");
  const action = String(body.action || "");
  const payload: unknown = body.payload ?? {};
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return apiErrorResponse(400, "بيانات الإجراء غير صالحة");
  }
  const p = payload as Record<string, any>;
  if (action === "setVip") return apiErrorResponse(400, "إجراء غير معروف");
  if (action === "upsertCourse" && p.kind === "vip") return apiErrorResponse(400, "نوع غير معروف");

  try {
    const db = supabaseAdmin();
    const auditContext = await captureAdminAuditContext(db, action, p);
    const respond = async (result: Record<string, unknown>) => {
      if (auditContext) {
        try {
          await writeAdminAuditLog(db, me, action, auditContext, result, p);
        } catch (error) {
          // التغيير نجح فعلاً في القاعدة: لا يُفشل الإجراء بسبب تعذّر تسجيله، بل يُبلّغ بتحذير.
          logApiError("/api/admin/action", error);
          return NextResponse.json({ ...result, auditWarning: true });
        }
      }
      return NextResponse.json(result);
    };

    switch (action) {
      /* ---------- المستخدمون ---------- */
      case "createUser": {
        const email = String(p.email || "").toLowerCase().trim();
        const password = String(p.password || "").slice(0, 72);
        if (!email || password.length < 8) return apiErrorResponse(400, "بيانات غير صالحة");
        const { data, error } = await db.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: p.fullName || "" },
        });
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: data.user?.id });
      }
      case "setRole": {
        const { error } = await db.from("profiles").update({ role: p.role === "admin" ? "admin" : "student" }).eq("id", p.userId);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.userId });
      }
      case "grant": {
        // منح وصول (كورس/مستوى) — المصدر ضمن قائمة معروفة فقط
        const source = ["manual", "grant", "free", "purchase"].includes(String(p.source)) ? String(p.source) : "grant";
        const { error } = await db.from("access").upsert(
          {
            user_id: p.userId,
            course_id: p.courseId || null,
            level_id: p.levelId || null,
            source,
          },
          { onConflict: "user_id,course_id,level_id" },
        );
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.userId });
      }
      case "revoke": {
        if (!p.userId || (!p.courseId && !p.levelId)) return apiErrorResponse(400, "بيانات غير صالحة");
        let q = db.from("access").delete().eq("user_id", p.userId);
        if (p.courseId) q = q.eq("course_id", p.courseId);
        if (p.levelId) q = q.eq("level_id", p.levelId);
        const { error } = await q;
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.userId });
      }

      /* ---------- الكورسات ---------- */
      case "upsertCourse": {
        let existingPublished = false;
        if (p.id) {
          const { data: existing, error: existingError } = await db.from("courses").select("is_published,kind").eq("id", p.id).maybeSingle();
          if (existingError) return failedApiOperation("/api/admin/action", existingError);
          if (!existing) return apiErrorResponse(404, "الكورس غير موجود");
          if (existing.kind === "vip") return apiErrorResponse(400, "نوع غير معروف");
          existingPublished = Boolean(existing.is_published);
        }
        const row = {
          id: p.id || undefined,
          slug: p.slug || slugify(String(p.title_ar || "course")),
          title_ar: String(p.title_ar || "بدون عنوان"),
          title_en: p.title_en || null,
          title_zh: p.title_zh || null,
          subtitle_ar: p.subtitle_ar || null,
          subtitle_en: p.subtitle_en || null,
          subtitle_zh: p.subtitle_zh || null,
          kind: ["main", "vip", "consult"].includes(p.kind) ? p.kind : "main",
          sort: Number(p.sort || 0),
          cover_url: p.cover_url || null,
          is_new: Boolean(p.is_new),
          is_published: existingPublished,
          relation: p.relation === "unrelated" ? "unrelated" : "sequential",
          price_cents: p.price_cents == null || p.price_cents === "" ? null : Math.round(Number(p.price_cents)),
          is_free: Boolean(p.is_free),
        };
        const { data, error } = await db.from("courses").upsert(row).select().maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, course: data });
      }
      case "setCoursePublished": {
        if (typeof p.is_published !== "boolean" || !p.id) {
          return apiErrorResponse(400, "معرّف الكورس وحالة النشر مطلوبان");
        }
        const { data: course, error: readError } = await db.from("courses").select("id,title_ar,slug,price_cents,is_free,is_published,kind").eq("id", p.id).maybeSingle();
        if (readError) return failedApiOperation("/api/admin/action", readError);
        if (!course) return apiErrorResponse(404, "الكورس غير موجود");
        if (p.is_published && course.kind === "vip") return apiErrorResponse(400, "نوع غير معروف");
        if (p.is_published) {
          if (!course.title_ar?.trim() || !course.slug?.trim()) {
            return apiErrorResponse(400, "أضف عنواناً ورابطاً صالحين قبل نشر الكورس");
          }
          if (!course.is_free && (!Number.isInteger(course.price_cents) || course.price_cents <= 0)) {
            return apiErrorResponse(400, "أضف سعراً صالحاً أو اجعل الكورس مجانياً قبل النشر");
          }
          const { data: courseLevels, error: levelError } = await db.from("levels").select("id").eq("course_id", p.id);
          if (levelError) return failedApiOperation("/api/admin/action", levelError);
          if (!courseLevels?.length) return apiErrorResponse(400, "أضف مستوى واحداً على الأقل قبل نشر الكورس");
          const { count: lessonCount, error: lessonError } = await db.from("lessons").select("id", { count: "exact", head: true }).in("level_id", courseLevels.map((level: { id: string }) => level.id));
          if (lessonError) return failedApiOperation("/api/admin/action", lessonError);
          if (!lessonCount) return apiErrorResponse(400, "أضف درساً واحداً على الأقل قبل نشر الكورس");
        }
        const { data, error } = await db.from("courses").update({ is_published: p.is_published }).eq("id", p.id).select().maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, course: data, id: p.id });
      }
      case "deleteCourse": {
        return apiErrorResponse(409, "حذف الكورس نهائياً متوقف. استخدم إلغاء النشر لحفظه واستعادته لاحقاً.");
      }
      case "upsertLevel": {
        const row = {
          id: p.id || undefined,
          course_id: p.courseId,
          title_ar: String(p.title_ar || "مستوى"),
          title_en: p.title_en || null,
          title_zh: p.title_zh || null,
          description_ar: p.description_ar || null,
          description_en: p.description_en || null,
          description_zh: p.description_zh || null,
          sort: Number(p.sort || 0),
          relation: p.relation === "unrelated" ? "unrelated" : "sequential",
          price_cents: p.price_cents == null || p.price_cents === "" ? null : Math.round(Number(p.price_cents)),
          is_free: Boolean(p.is_free),
        };
        const { data, error } = await db.from("levels").upsert(row).select().maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, level: data });
      }
      case "deleteLevel": {
        const { error } = await db.from("levels").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "upsertLesson": {
        const row = {
          id: p.id || undefined,
          level_id: p.levelId,
          subsection: ["exercises", "writing", "mistakes", "feedback", "faq"].includes(p.subsection) ? p.subsection : "exercises",
          title_ar: String(p.title_ar || "درس"),
          title_en: p.title_en || null,
          title_zh: p.title_zh || null,
          kind: ["video", "drive", "text"].includes(p.kind) ? p.kind : "video",
          sort: Number(p.sort || 0),
          drive_url: p.drive_url || null,
          body_ar: p.body_ar || null,
          body_en: p.body_en || null,
          body_zh: p.body_zh || null,
          is_free_preview: Boolean(p.is_free_preview),
          langs: Array.isArray(p.langs) ? p.langs : null,
        };
        const { data, error } = await db.from("lessons").upsert(row).select().maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, lesson: data });
      }
      case "deleteLesson": {
        const { error } = await db.from("lessons").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }

      /* ---------- الطلبات اليدوية ---------- */
      case "approveOrder": {
        // موافقة: أنشئ المستخدم إن لم يوجد + فعّل الوصول
        const { data: order, error: orderError } = await db.from("manual_orders").select("*").eq("id", p.id).maybeSingle();
        if (orderError) return failedApiOperation("/api/admin/action", orderError);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const o = order as any;
        if (!o) return apiErrorResponse(404, "الطلب غير موجود");
        if (o.status === "approved") return respond({ ok: true, id: p.id, userId: o.user_id, alreadyApproved: true });
        if (o.status && o.status !== "pending") return apiErrorResponse(409, "الطلب غير معلّق");
        let userId = o.user_id as string | null;
        if (!userId) {
          const email = String(o.email || "").trim().toLowerCase();
          const { data: profile, error: profileError } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
          if (profileError) return failedApiOperation("/api/admin/action", profileError);
          userId = (profile?.id as string | undefined) || null;
          if (!userId) {
            const tempPassword = crypto.randomUUID().slice(0, 10) + "Aa1";
            const { data: created, error: createError } = await db.auth.admin.createUser({
              email,
              password: tempPassword,
              email_confirm: true,
              user_metadata: { full_name: o.full_name || "" },
            });
            if (createError) return failedApiOperation("/api/admin/action", createError);
            userId = created.user?.id || null;
            if (!userId) return failedApiOperation("/api/admin/action", new Error("User creation returned no id"));
          }

          // Link first: failed access writes can then be retried without creating another account.
          const { error: linkError } = await db.from("manual_orders").update({ user_id: userId }).eq("id", p.id);
          if (linkError) return failedApiOperation("/api/admin/action", linkError);
        }
        // طلبات الباقات: وزّع الوصول على كورسات الباقة كما يفعل webhook، بدل صف يتيم بلا كورس.
        let accessRows: Array<{ user_id: string; course_id: string | null; level_id: string | null; source: string }> = [
          { user_id: userId, course_id: o.course_id, level_id: o.level_id, source: "manual" },
        ];
        if (o.package_id && !o.course_id && !o.level_id) {
          const { data: pkg, error: packageError } = await db.from("packages").select("course_ids,all_courses").eq("id", o.package_id).maybeSingle();
          if (packageError) return failedApiOperation("/api/admin/action", packageError);
          if (!pkg) return apiErrorResponse(404, "الباقة غير موجودة");
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const prow = pkg as any;
          let courseIds: string[];
          if (prow.all_courses || !prow.course_ids) {
            const { data: courses, error: coursesError } = await db.from("courses").select("id").eq("is_published", true);
            if (coursesError) return failedApiOperation("/api/admin/action", coursesError);
            courseIds = ((courses || []) as Array<{ id: string }>).map((course) => course.id);
          } else {
            courseIds = (Array.isArray(prow.course_ids) ? prow.course_ids : []) as string[];
          }
          accessRows = courseIds.map((courseId) => ({ user_id: userId, course_id: courseId, level_id: null, source: "manual" }));
        }
        if (!accessRows.length) return apiErrorResponse(404, "الباقة غير موجودة");
        const { error: accessError } = await db.from("access").upsert(
          accessRows.length === 1 ? accessRows[0] : accessRows,
          { onConflict: "user_id,course_id,level_id" },
        );
        if (accessError) return failedApiOperation("/api/admin/action", accessError);
        const { error: updateError } = await db.from("manual_orders").update({
          status: "approved",
          note: p.note || null,
          reviewed_by: me.id,
          reviewed_at: new Date().toISOString(),
        }).eq("id", p.id);
        if (updateError) return failedApiOperation("/api/admin/action", updateError);
        if (o.coupon_code) {
          const { error: couponError } = await db.rpc("apply_coupon", { p_code: o.coupon_code, p_kind: o.course_id ? "course" : o.package_id ? "package" : "level", p_order_id: o.id });
          if (couponError) return failedApiOperation("/api/admin/action", couponError);
        }
        return respond({ ok: true, userId, id: p.id });
      }
      case "rejectOrder": {
        const { data: orderRow, error: orderError } = await db.from("manual_orders").select("id,status,coupon_code,course_id,package_id,level_id").eq("id", p.id).maybeSingle();
        if (orderError) return failedApiOperation("/api/admin/action", orderError);
        if (!orderRow) return apiErrorResponse(404, "الطلب غير موجود");
        const order = orderRow as Record<string, any>;
        if (order.status && order.status !== "pending") return apiErrorResponse(409, "الطلب غير معلّق");
        const { error } = await db.from("manual_orders").update({
          status: "rejected",
          note: p.note || null,
          reviewed_by: me.id,
          reviewed_at: new Date().toISOString(),
        }).eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        if (order.coupon_code) {
          const { error: couponError } = await db.rpc("release_coupon", { p_code: order.coupon_code, p_kind: order.course_id ? "course" : order.package_id ? "package" : "level", p_order_id: order.id });
          if (couponError) return failedApiOperation("/api/admin/action", couponError);
        }
        return respond({ ok: true, id: p.id });
      }

      /* ---------- الباقات والكوبونات ---------- */
      case "upsertPackage": {
        const row = {
          id: p.id || undefined,
          title_ar: String(p.title_ar || "باقة"),
          title_en: p.title_en || null,
          description_ar: p.description_ar || null,
          description_en: p.description_en || null,
          price_cents: Math.round(Number(p.price_cents || 0)),
          all_courses: Boolean(p.all_courses),
          course_ids: p.all_courses ? null : Array.isArray(p.course_ids) ? p.course_ids : [],
          is_active: Boolean(p.is_active),
          sort: Number(p.sort || 0),
        };
        const { data, error } = await db.from("packages").upsert(row).select().maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: data?.id });
      }
      case "deletePackage": {
        const { error } = await db.from("packages").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "upsertCoupon": {
        const code = String(p.code || "").toUpperCase().trim().slice(0, 40);
        const discountType = p.discount_type === "amount" ? "amount" : "percent";
        const percent = discountType === "percent" ? Math.max(1, Math.min(100, Math.round(Number(p.percent_off || 10)))) : null;
        const amountOff = discountType === "amount" ? Math.max(1, Math.round(Number(p.amount_off_cents || 0))) : null;
        const status = ["active", "paused", "stopped"].includes(String(p.status)) ? String(p.status) : "active";
        if (!code) return apiErrorResponse(400, "بيانات غير صالحة");
        if (discountType === "amount" && !amountOff) return apiErrorResponse(400, "بيانات غير صالحة");
        if (p.max_uses != null && p.max_uses !== "" && !(Number(p.max_uses) > 0)) return apiErrorResponse(400, "بيانات غير صالحة");
        const { data: existing, error: existingError } = await db.from("coupons").select("used_count").eq("code", code).maybeSingle();
        if (existingError) return failedApiOperation("/api/admin/action", existingError);
        const { error } = await db.from("coupons").upsert({
          code,
          discount_type: discountType,
          percent_off: percent,
          amount_off_cents: amountOff,
          max_uses: p.max_uses == null || p.max_uses === "" ? null : Math.round(Number(p.max_uses)),
          starts_at: p.starts_at || null,
          expires_at: p.expires_at || null,
          status,
          ...(existing ? {} : { used_count: 0 }),
        });
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, code });
      }
      case "setCouponStatus": {
        const code = String(p.code || "").toUpperCase().trim();
        const status = String(p.status || "");
        if (!code || !["active", "paused", "stopped"].includes(status)) return apiErrorResponse(400, "بيانات غير صالحة");
        const { error } = await db.from("coupons").update({ status }).eq("code", code);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, code });
      }
      case "deleteCoupon": {
        const { error } = await db.from("coupons").delete().eq("code", p.code);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, code: p.code });
      }

      /* ---------- طرق الدفع ---------- */
      case "togglePaymentMethod": {
        const { error } = await db.from("payment_methods").update({ enabled: Boolean(p.enabled) }).eq("key", p.key);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, key: p.key });
      }
      case "savePaymentInstructions": {
        const { error } = await db
          .from("payment_methods")
          .update({ instructions_ar: p.instructions_ar || null, instructions_en: p.instructions_en || null })
          .eq("key", p.key);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, key: p.key });
      }

      /* ---------- المحتوى التشويقي ---------- */
      case "upsertTestimonial": {
        const { data, error } = await db.from("testimonials").upsert({
          id: p.id || undefined,
          student_name: String(p.student_name || "طالب"),
          avatar_url: p.avatar_url || null,
          rating: Math.max(1, Math.min(5, Math.round(Number(p.rating || 5)))),
          body_ar: String(p.body_ar || ""),
          body_en: p.body_en || null,
          approved: Boolean(p.approved),
        }).select("id").maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: data?.id });
      }
      case "deleteTestimonial": {
        const { error } = await db.from("testimonials").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "upsertTopStudent": {
        const { data, error } = await db.from("top_students").upsert({
          id: p.id || undefined,
          student_name: String(p.student_name || ""),
          avatar_url: p.avatar_url || null,
          reason_ar: p.reason_ar || null,
          reason_en: p.reason_en || null,
          sort: Number(p.sort || 0),
        }).select("id").maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: data?.id });
      }
      case "deleteTopStudent": {
        const { error } = await db.from("top_students").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "upsertWork": {
        const { data, error } = await db.from("student_works").upsert({
          id: p.id || undefined,
          student_name: String(p.student_name || ""),
          image_url: String(p.image_url || ""),
          caption_ar: p.caption_ar || null,
          caption_en: p.caption_en || null,
          approved: Boolean(p.approved),
        }).select("id").maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: data?.id });
      }
      case "deleteWork": {
        const { error } = await db.from("student_works").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "upsertFaq": {
        const { data, error } = await db.from("faqs").upsert({
          id: p.id || undefined,
          question_ar: String(p.question_ar || ""),
          question_en: p.question_en || null,
          answer_ar: String(p.answer_ar || ""),
          answer_en: p.answer_en || null,
          video_lesson_id: p.video_lesson_id || null,
          sort: Number(p.sort || 0),
        }).select("id").maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: data?.id });
      }
      case "deleteFaq": {
        const { error } = await db.from("faqs").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }

      /* ---------- الاستشارات و VIP والتبرعات ---------- */
      case "setConsultStatus": {
        if (!["new", "contacted", "closed"].includes(String(p.status))) return apiErrorResponse(400, "بيانات غير صالحة");
        const { error } = await db.from("consult_requests").update({ status: String(p.status) }).eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "setVip": {
        const { error } = await db.from("vip_config").upsert({
          id: 1,
          enabled: Boolean(p.enabled),
          title_ar: p.title_ar || null,
          title_en: p.title_en || null,
          starts_at: p.starts_at || null,
          join_url: p.join_url || null,
          description_ar: p.description_ar || null,
          description_en: p.description_en || null,
        });
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: 1 });
      }

      /* ---------- رفع الفيديو (دبلجة لكل لغة) ---------- */
      case "attachVideo": {
        // يربط مرجع الفيديو (Bunny أو Google Drive) بدرس + لغة (كل لغة فيديو منفصل).
        // Same language twice is refused unless the admin explicitly replaces it.
        const lessonId = String(p.lessonId || "");
        const lang = p.lang === "en" ? "en" : p.lang === "zh" ? "zh" : "ar";
        const source = decodeVideoRef(p.videoRef || p.bunnyVideoId);
        if (!lessonId || !source) return apiErrorResponse(400, "بيانات غير صالحة");
        const bunnyVideoId = encodeVideoRef(source);
        const { data: lessonRow, error: lessonError } = await db.from("lessons").select("id").eq("id", lessonId).maybeSingle();
        if (lessonError) return failedApiOperation("/api/admin/action", lessonError);
        if (!lessonRow) return apiErrorResponse(404, "الدرس غير موجود");
        const { data: existingVideo, error: videoError } = await db.from("lesson_videos").select("id,bunny_video_id").eq("lesson_id", lessonId).eq("lang", lang).maybeSingle();
        if (videoError) return failedApiOperation("/api/admin/action", videoError);
        if (existingVideo && p.replace !== true) {
          return apiErrorResponse(409, "الفيديو مرفوع مسبقاً لهذه اللغة");
        }
        const { error } = await db.from("lesson_videos").upsert(
          { lesson_id: lessonId, lang, bunny_video_id: bunnyVideoId, duration_seconds: p.durationSeconds || null },
          { onConflict: "lesson_id,lang" },
        );
        if (error) return failedApiOperation("/api/admin/action", error);
        const { data: videoRows, error: langsError } = await db.from("lesson_videos").select("lang").eq("lesson_id", lessonId);
        if (langsError) return failedApiOperation("/api/admin/action", langsError);
        const langs = Array.from(new Set(((videoRows || []) as Array<{ lang: string }>).map((row) => row.lang)));
        const { error: lessonUpdateError } = await db.from("lessons").update({ langs }).eq("id", lessonId);
        if (lessonUpdateError) return failedApiOperation("/api/admin/action", lessonUpdateError);
        return respond({ ok: true, lessonId, lang });
      }
      case "detachVideo": {
        const lessonId = String(p.lessonId || "");
        const lang = p.lang === "en" ? "en" : p.lang === "zh" ? "zh" : "ar";
        if (!lessonId) return apiErrorResponse(400, "بيانات غير صالحة");
        const { error } = await db.from("lesson_videos").delete().eq("lesson_id", lessonId).eq("lang", lang);
        if (error) return failedApiOperation("/api/admin/action", error);
        const { data: videoRows, error: readError } = await db.from("lesson_videos").select("lang").eq("lesson_id", lessonId);
        if (readError) return failedApiOperation("/api/admin/action", readError);
        const langs = Array.from(new Set(((videoRows || []) as Array<{ lang: string }>).map((row) => row.lang)));
        const { error: lessonError } = await db.from("lessons").update({ langs }).eq("id", lessonId);
        if (lessonError) return failedApiOperation("/api/admin/action", lessonError);
        return respond({ ok: true, lessonId, lang });
      }
      case "moveContent": {
        const entity = String(p.entity || "");
        const direction = p.direction === "up" ? -1 : p.direction === "down" ? 1 : 0;
        if (!["course", "level", "lesson"].includes(entity) || !p.id || !direction) {
          return apiErrorResponse(400, "بيانات غير صالحة");
        }
        const table = entity === "course" ? "courses" : entity === "level" ? "levels" : "lessons";
        const { data: current, error: currentError } = await db.from(table).select("id,sort,course_id,level_id").eq("id", p.id).maybeSingle();
        if (currentError) return failedApiOperation("/api/admin/action", currentError);
        if (!current) return apiErrorResponse(404, "غير موجود");
        const currentRow = current as Record<string, any>;
        let siblingsQuery = db.from(table).select("id,sort").order("sort");
        if (entity === "level") siblingsQuery = siblingsQuery.eq("course_id", currentRow.course_id);
        if (entity === "lesson") siblingsQuery = siblingsQuery.eq("level_id", currentRow.level_id);
        const { data: siblings, error: siblingsError } = await siblingsQuery;
        if (siblingsError) return failedApiOperation("/api/admin/action", siblingsError);
        const rows = ((siblings || []) as Array<Record<string, any>>).slice().sort((a, b) => Number(a.sort) - Number(b.sort));
        const index = rows.findIndex((row) => row.id === p.id);
        const other = rows[index + direction];
        if (index < 0 || !other) return respond({ ok: true, id: p.id, moved: false });
        const { error: firstError } = await db.from(table).update({ sort: Number(other.sort) }).eq("id", p.id);
        if (firstError) return failedApiOperation("/api/admin/action", firstError);
        const { error: secondError } = await db.from(table).update({ sort: Number(rows[index].sort) }).eq("id", other.id);
        if (secondError) return failedApiOperation("/api/admin/action", secondError);
        return respond({ ok: true, id: p.id, moved: true });
      }

      /* ---------- الاستشارات ---------- */
      case "upsertConsultationType": {
        const duration = Math.round(Number(p.duration_minutes || 30));
        const price = Math.round(Number(p.price_cents || 0));
        if (duration < 15 || duration > 240 || price < 0) return apiErrorResponse(400, "بيانات غير صالحة");
        const { data, error } = await db.from("consultation_types").upsert({
          id: p.id || undefined,
          title_ar: String(p.title_ar || "استشارة"),
          title_en: p.title_en || null,
          description_ar: p.description_ar || null,
          description_en: p.description_en || null,
          duration_minutes: duration,
          price_cents: price,
          is_active: p.is_active === undefined ? true : Boolean(p.is_active),
          sort: Number(p.sort || 0),
        }).select("id").maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: data?.id || p.id });
      }
      case "deleteConsultationType": {
        const { data: typeSlots, error: typeSlotError } = await db.from("consultation_slots").select("id").eq("type_id", p.id);
        if (typeSlotError) return failedApiOperation("/api/admin/action", typeSlotError);
        const slotIds = (typeSlots || []).map((slot: Record<string, string>) => slot.id);
        if (slotIds.length) {
          const { count, error: bookingCountError } = await db.from("consultation_bookings").select("id", { count: "exact", head: true }).in("slot_id", slotIds);
          if (bookingCountError) return failedApiOperation("/api/admin/action", bookingCountError);
          if (count) return apiErrorResponse(409, "الموعد محجوز");
        }
        const { data, error } = await db.from("consultation_types").delete().eq("id", p.id).select("id").maybeSingle();
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id, deleted: Boolean(data) });
      }
      case "createConsultationSlots": {
        const typeId = String(p.typeId || "");
        const startsAt = Array.isArray(p.startsAt) ? p.startsAt.map((value) => String(value)) : [];
        if (!typeId || !startsAt.length) return apiErrorResponse(400, "بيانات غير صالحة");
        if (startsAt.some((value) => Number.isNaN(new Date(value).getTime()))) return apiErrorResponse(400, "بيانات غير صالحة");
        const { data: typeRow, error: typeError } = await db.from("consultation_types").select("id").eq("id", typeId).maybeSingle();
        if (typeError) return failedApiOperation("/api/admin/action", typeError);
        if (!typeRow) return apiErrorResponse(404, "الاستشارة غير موجودة");
        const rows = startsAt.map((starts_at) => ({ type_id: typeId, starts_at, status: "open" }));
        const { error } = await db.from("consultation_slots").upsert(rows, { onConflict: "type_id,starts_at", ignoreDuplicates: true });
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, count: rows.length });
      }
      case "deleteConsultationSlot": {
        const { data: slot, error: slotError } = await db.from("consultation_slots").select("id,status").eq("id", p.id).maybeSingle();
        if (slotError) return failedApiOperation("/api/admin/action", slotError);
        if (!slot) return apiErrorResponse(404, "الموعد غير موجود");
        if ((slot as Record<string, unknown>).status === "booked") return apiErrorResponse(409, "لا يمكن حذف موعد محجوز");
        const { error } = await db.from("consultation_slots").delete().eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "setConsultationSlotStatus": {
        const status = String(p.status || "");
        if (!["open", "closed"].includes(status)) return apiErrorResponse(400, "بيانات غير صالحة");
        const { data: slot, error: slotError } = await db.from("consultation_slots").select("id,status").eq("id", p.id).maybeSingle();
        if (slotError) return failedApiOperation("/api/admin/action", slotError);
        if (!slot) return apiErrorResponse(404, "الموعد غير موجود");
        if ((slot as Record<string, unknown>).status === "booked") return apiErrorResponse(409, "الموعد محجوز");
        const { error } = await db.from("consultation_slots").update({ status }).eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        return respond({ ok: true, id: p.id });
      }
      case "setBookingStatus": {
        const status = String(p.status || "");
        if (!["confirmed", "cancelled", "completed"].includes(status)) return apiErrorResponse(400, "بيانات غير صالحة");
        const { data: booking, error: bookingError } = await db.from("consultation_bookings").select("id,slot_id,status,coupon_code").eq("id", p.id).maybeSingle();
        if (bookingError) return failedApiOperation("/api/admin/action", bookingError);
        if (!booking) return apiErrorResponse(404, "الحجز غير موجود");
        const row = booking as Record<string, any>;
        if (row.status === "cancelled") return apiErrorResponse(409, "الحجز ملغى");
        const { error } = await db.from("consultation_bookings").update({
          status,
          admin_note: p.note || null,
          updated_at: new Date().toISOString(),
        }).eq("id", p.id);
        if (error) return failedApiOperation("/api/admin/action", error);
        if (status === "confirmed" && row.coupon_code) {
          const { error: couponError } = await db.rpc("apply_coupon", { p_code: row.coupon_code, p_kind: "consultation", p_order_id: row.id });
          if (couponError) return failedApiOperation("/api/admin/action", couponError);
        }
        if (status === "cancelled") {
          const { error: slotError } = await db.from("consultation_slots").update({ status: "open" }).eq("id", row.slot_id);
          if (slotError) return failedApiOperation("/api/admin/action", slotError);
          if (row.coupon_code) {
            const { error: couponError } = await db.rpc("release_coupon", { p_code: row.coupon_code, p_kind: "consultation", p_order_id: row.id });
            if (couponError) return failedApiOperation("/api/admin/action", couponError);
          }
        }
        return respond({ ok: true, id: p.id, status });
      }

      default:
        return apiErrorResponse(400, "إجراء غير معروف");
    }
  } catch (e) {
    return unexpectedApiError("/api/admin/action", e);
  }
}

export const POST = apiRoute("/api/admin/action", withSession(postAdminAction));
