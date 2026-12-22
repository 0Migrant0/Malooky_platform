import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import { getFiles } from "@/lib/d1/env";
import { encodeVideoRef } from "@/lib/video";
import { apiErrorResponse, apiRoute, failedApiOperation } from "@/lib/api-error";

export const dynamic = "force-dynamic";

/** مجلد التخزين داخل R2 — المفتاح النهائي `lesson-videos/<lesson>/<lang>-<uuid>.<ext>`. */
const BUCKET = "lesson-videos";
const MAX_BYTES = 100 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/x-m4v": "m4v",
  "video/ogg": "ogv",
};

type FileStore = {
  put: (
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream,
    options?: { httpMetadata?: { contentType?: string } },
  ) => Promise<unknown>;
};

/**
 * يكتب جسم الطلب في R2. R2 يقبل بثاً بطول معروف فقط، لذا نستخدم FixedLengthStream
 * حين يكون المقاس معلوماً (المتصفح يرسله دائماً مع الملف)، وإلا نقرأه في الذاكرة.
 */
async function storeBody(files: FileStore, key: string, body: ReadableStream, length: number, contentType: string) {
  const FixedLengthStream = (globalThis as {
    FixedLengthStream?: new (length: number) => { readable: ReadableStream; writable: WritableStream };
  }).FixedLengthStream;
  if (!FixedLengthStream || !(length > 0)) {
    const bytes = await new Response(body).arrayBuffer();
    await files.put(key, bytes, { httpMetadata: { contentType } });
    return;
  }
  const { readable, writable } = new FixedLengthStream(length);
  const piping = body.pipeTo(writable);
  await Promise.all([piping, files.put(key, readable, { httpMetadata: { contentType } })]);
}

/**
 * رفع ملف فيديو من جهاز الأدمن مباشرة (بدون رابط).
 * الجسم هو الملف الخام، والمقاس يأتي من Content-Length حتى يُبث إلى R2 بدون تحميله في الذاكرة.
 */
async function postUpload(req: Request) {
  const me = await getUserFromCookies({ throwOnError: true });
  if (!me || me.role !== "admin") return apiErrorResponse(403, "صلاحيات غير كافية");

  const url = new URL(req.url);
  const lessonId = String(url.searchParams.get("lessonId") || "");
  const requestedLang = url.searchParams.get("lang");
  const lang = requestedLang === "en" ? "en" : requestedLang === "zh" ? "zh" : "ar";
  const replace = url.searchParams.get("replace") === "true";
  if (!lessonId) return apiErrorResponse(400, "بيانات غير صالحة");

  const contentType = String(req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const extension = ALLOWED[contentType];
  if (!extension) return apiErrorResponse(400, "صيغة غير مدعومة");
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) return apiErrorResponse(400, "حجم الفيديو كبير (الحد 100MB)");
  if (!req.body) return apiErrorResponse(400, "بيانات غير صالحة");

  const db = supabaseAdmin();
  const lessonRes = await db.from("lessons").select("id").eq("id", lessonId).maybeSingle();
  if (lessonRes.error) return failedApiOperation("/api/admin/video-upload", lessonRes.error, "dashboard");
  if (!lessonRes.data) return apiErrorResponse(404, "الدرس غير موجود");

  const existing = await db.from("lesson_videos").select("id").eq("lesson_id", lessonId).eq("lang", lang).maybeSingle();
  if (existing.error) return failedApiOperation("/api/admin/video-upload", existing.error, "dashboard");
  if (existing.data && !replace) return apiErrorResponse(409, "الفيديو مرفوع مسبقاً لهذه اللغة");

  const path = `${lessonId}/${lang}-${crypto.randomUUID()}.${extension}`;
  const key = `${BUCKET}/${path}`;
  try {
    const files = await getFiles();
    await storeBody(files as unknown as FileStore, key, req.body, declared, contentType);
  } catch (error) {
    return failedApiOperation("/api/admin/video-upload", error, "dashboard");
  }

  const ref = encodeVideoRef({ provider: "file", id: key });
  const writeRes = await db
    .from("lesson_videos")
    .upsert({ lesson_id: lessonId, lang, bunny_video_id: ref }, { onConflict: "lesson_id,lang" });
  if (writeRes.error) return failedApiOperation("/api/admin/video-upload", writeRes.error, "dashboard");

  const langsRes = await db.from("lesson_videos").select("lang").eq("lesson_id", lessonId);
  if (langsRes.error) return failedApiOperation("/api/admin/video-upload", langsRes.error, "dashboard");
  const langs = Array.from(new Set(((langsRes.data || []) as Array<{ lang: string }>).map((row) => row.lang)));
  const lessonUpdate = await db.from("lessons").update({ langs }).eq("id", lessonId);
  if (lessonUpdate.error) return failedApiOperation("/api/admin/video-upload", lessonUpdate.error, "dashboard");

  return NextResponse.json({ ok: true, ref });
}

export const POST = apiRoute("/api/admin/video-upload", postUpload, "dashboard");
