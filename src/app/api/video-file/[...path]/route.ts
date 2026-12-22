import { NextResponse } from "next/server";
import { supabaseAdmin, getUserFromCookies } from "@/lib/supabase";
import { getFiles } from "@/lib/d1/env";
import { FILE_PREFIX } from "@/lib/video";
import { checkLessonPlayback } from "@/lib/video-access";
import { apiRoute } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const RANGE = /^bytes=(\d*)-(\d*)$/;

/**
 * بث فيديو مرفوع من R2. لا يعمل إلا لمستخدم مسجّل يملك حق مشاهدة الدرس
 * الذي ينتمي إليه الملف (أو للأدمن). يدعم طلبات المدى (Range) ليتقدّم المشغّل.
 */
async function getVideoFile(req: Request, context: { params: Promise<{ path: string[] }> }) {
  const me = await getUserFromCookies({ throwOnError: true });
  if (!me) return NextResponse.json({ error: "تسجيل الدخول مطلوب" }, { status: 401 });

  const { path } = await context.params;
  const segments = Array.isArray(path) ? path : [];
  let key: string;
  try {
    key = segments.map((segment) => decodeURIComponent(segment)).join("/");
  } catch {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }
  if (!key || key.includes("..")) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  const db = supabaseAdmin();
  const rowRes = await db
    .from("lesson_videos")
    .select("lesson_id")
    .eq("bunny_video_id", `${FILE_PREFIX}${key}`)
    .maybeSingle();
  if (rowRes.error) {
    return NextResponse.json({ error: "تعذّر تشغيل الفيديو، حاول مرة أخرى." }, { status: 500 });
  }
  const row = rowRes.data as { lesson_id: string } | null;
  if (!row) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  if (me.role !== "admin") {
    const access = await checkLessonPlayback(db, me.id, row.lesson_id);
    if (!access.ok) {
      if (access.reason === "unavailable") {
        return NextResponse.json({ error: "تعذّر تشغيل الفيديو، حاول مرة أخرى." }, { status: 500 });
      }
      if (access.reason === "forbidden") {
        return NextResponse.json({ error: "غير مصرّح — أكمل المستوى السابق أو سجّل في الكورس" }, { status: 403 });
      }
      return NextResponse.json({ error: "غير موجود" }, { status: 404 });
    }
  }

  const match = req.headers.get("range") ? RANGE.exec(String(req.headers.get("range")).trim()) : null;
  const offset = match ? Number(match[1] || 0) : 0;
  const end = match && match[2] ? Number(match[2]) : undefined;
  const length = end !== undefined && end >= offset ? end - offset + 1 : undefined;

  let object;
  try {
    const files = await getFiles();
    object = await files.get(key, match ? { range: { offset, length } } : undefined);
  } catch {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }
  if (!object) return NextResponse.json({ error: "غير موجود" }, { status: 404 });

  const headers = new Headers({
    "content-type": object.httpMetadata?.contentType || "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "private, no-store",
  });
  const total = object.size;

  if (match) {
    const last = end !== undefined && total === undefined ? end : (total !== undefined ? Math.min(total - 1, end ?? total - 1) : undefined);
    if (total !== undefined && offset >= total) {
      headers.set("content-range", `bytes */${total}`);
      return new Response(null, { status: 416, headers });
    }
    if (last !== undefined) {
      headers.set("content-range", `bytes ${offset}-${last}/${total ?? "*"}`);
      headers.set("content-length", String(last - offset + 1));
    }
    if (total !== undefined) headers.set("content-length", String((last ?? total - 1) - offset + 1));
    return new Response(object.body, { status: 206, headers });
  }

  if (total !== undefined) headers.set("content-length", String(total));
  return new Response(object.body, { status: 200, headers });
}

export const GET = apiRoute("/api/video-file", getVideoFile, "video");
