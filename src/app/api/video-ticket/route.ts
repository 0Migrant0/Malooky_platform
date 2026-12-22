import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import { buildPlayback, bunnyConfigured } from "@/lib/bunny";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { videoSecurity } from "@/lib/tokens";
import { pickLang } from "@/lib/access";
import type { Lesson } from "@/lib/types";
import type { VideoLang } from "@/lib/i18n";
import { apiErrorResponse, apiRoute, failedApiOperation } from "@/lib/api-error";
import { decodeVideoRef, driveEmbedUrl } from "@/lib/video";
import { checkLessonPlayback } from "@/lib/video-access";

export const dynamic = "force-dynamic";

/**
 * تذكرة تشغيل آمنة:
 *  1) مصادقة إلزامية
 *  2) تحقق وصول: معاينة مجانية أو مستوى مفتوح (تسلسل/شراء/استثناء)
 *  3) حد معدل
 *  4) إصدار رابط قصير الأجل — لا روابط دائمة
 */
async function postVideoTicket(req: Request) {
  const me = await getUserFromCookies({ throwOnError: true });
  if (!me) return apiErrorResponse(401, "تسجيل الدخول مطلوب");

  const rl = rateLimit(`vt:${me.id}:${clientIp(req)}`, videoSecurity.tokenRateLimit.limit, videoSecurity.tokenRateLimit.windowMs);
  if (!rl.ok) return apiErrorResponse(429, "طلبات كثيرة جداً");

  let body: Record<string, unknown> | null;
  try {
    const parsed: unknown = await req.json();
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return apiErrorResponse(400, "lessonId مطلوب");
  }
  if (!body) return apiErrorResponse(400, "lessonId مطلوب");
  const lessonId = String(body.lessonId || "");
  const requestedLang = String(body.lang || "ar");
  const lang: VideoLang = requestedLang === "en" ? "en" : requestedLang === "zh" ? "zh" : "ar";
  if (!lessonId) return apiErrorResponse(400, "lessonId مطلوب");

  const db = supabaseAdmin();

  // Resolve entitlement before looking up any video identifiers or playback metadata.
  const access = await checkLessonPlayback(db, me.id, lessonId);
  if (!access.ok) {
    if (access.reason === "unavailable") {
      return failedApiOperation("/api/video-ticket", new Error("entitlement query failed"), "video");
    }
    if (access.reason === "forbidden") {
      return apiErrorResponse(403, "غير مصرّح — أكمل المستوى السابق أو سجّل في الكورس");
    }
    if (access.reason === "level") return apiErrorResponse(404, "المستوى غير موجود");
    if (access.reason === "course") return apiErrorResponse(404, "الكورس غير متاح");
    return apiErrorResponse(404, "الدرس غير موجود");
  }
  const lesson = access.lesson;

  const { data: videoRow, error: videoError } = await db
    .from("lesson_videos")
    .select("bunny_video_id")
    .eq("lesson_id", lessonId)
    .eq("lang", pickLang(lesson as Lesson, lang))
    .maybeSingle();
  if (videoError) return failedApiOperation("/api/video-ticket", videoError, "video");

  // Backward compatibility for lessons that store a single video ID directly.
  const legacyResult = videoRow?.bunny_video_id
    ? { data: null, error: null }
    : await db.from("lessons").select("bunny_video_id").eq("id", lessonId).maybeSingle();
  if (legacyResult.error) return failedApiOperation("/api/video-ticket", legacyResult.error, "video");
  const { data: legacyVideo } = legacyResult;
  const source = decodeVideoRef(videoRow?.bunny_video_id || legacyVideo?.bunny_video_id);
  if (!source) return apiErrorResponse(404, "لا يوجد فيديو مرفوع لهذه اللغة بعد");

  const expiresAt = Date.now() + videoSecurity.tokenTtlSeconds * 1000;

  // ملف مرفوع على R2: يُبث من مسارنا بعد التحقق من الحق نفسه.
  if (source.provider === "file") {
    return NextResponse.json({ kind: "file", mediaUrl: `/api/video-file/${source.id}`, expiresAt });
  }

  // 3) إصدار الرابط: درايف رابط عام مباشر، وبانّي رابط موقّع قصير الأجل
  if (source.provider === "drive") {
    return NextResponse.json({ embedUrl: driveEmbedUrl(source.id), expiresAt });
  }

  if (!bunnyConfigured()) {
    return apiErrorResponse(503, "الخدمة غير مهيأة حالياً، حاول مرة أخرى لاحقاً.", "video");
  }

  const pb = buildPlayback(source.id, { lang });
  return NextResponse.json({ embedUrl: pb.embedUrl, expiresAt: pb.expiresAt });
}

export const POST = apiRoute("/api/video-ticket", postVideoTicket, "video");
