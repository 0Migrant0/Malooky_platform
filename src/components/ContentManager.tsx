"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import LocalizedLink from "@/components/LocalizedLink";
import { localizedField, localizeApiError } from "@/lib/i18n";
import { readApiResponse } from "@/lib/client-api";
import { encodeVideoRef, parseVideoSource } from "@/lib/video";
import { nextSort, lessonsMissingLang, lessonContentState, SUBSECTION_ORDER } from "@/lib/content-tree";
import type { Course, Lesson, Level } from "@/lib/types";
import type { VideoLang } from "@/lib/i18n";

type Row = Record<string, any>;
type Run = (action: string, payload?: Row, success?: string) => Promise<{ ok: boolean }>;

const SUBSECTION_COPY: Record<string, string> = {
  exercises: "تمارين",
  writing: "طريقة الكتابة",
  mistakes: "الأخطاء الشائعة",
  feedback: "الفيد باك",
  faq: "الأسئلة الشائعة",
};

export default function ContentManager({ data }: { data: Row }) {
  const { lang, tr } = useLang();
  const router = useRouter();
  const courses = data.courses as Course[];
  const levels = data.levels as Level[];
  const lessons = data.lessons as Lesson[];
  const videos = data.lessonVideos as Array<{ id: string; lesson_id: string; lang: VideoLang; bunny_video_id: string }>;
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const [uploadLang, setUploadLang] = useState<VideoLang>("ar");
  const [uploadLesson, setUploadLesson] = useState("");
  const [uploadRef, setUploadRef] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");

  const label = (lesson: Lesson) => {
    const level = levels.find((item) => item.id === lesson.level_id);
    const course = level ? courses.find((item) => item.id === level.course_id) : null;
    const parts = [course ? localizedField(lang, { ar: course.title_ar, en: course.title_en, zh: course.title_zh }) : "", level ? localizedField(lang, { ar: level.title_ar, en: level.title_en, zh: level.title_zh }) : ""].filter(Boolean);
    return `${parts.join(" / ")}${parts.length ? " / " : ""}${localizedField(lang, { ar: lesson.title_ar, en: lesson.title_en, zh: lesson.title_zh })}`;
  };

  const missing = useMemo(() => lessonsMissingLang(lessons, videos, uploadLang), [lessons, videos, uploadLang]);

  async function run(action: string, payload: Row = {}, success?: string) {
    setBusy(action);
    setToast("");
    try {
      const response = await fetch("/api/admin/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const result = await readApiResponse(response, (body) => body.ok === true);
      if (!result.ok) {
        setToast(`✗ ${localizeApiError(lang, result.error, "dashboard")}`);
        return { ok: false };
      }
      setToast(success ? tr(success) : tr("تم الحفظ ✓"));
      router.refresh();
      return { ok: true };
    } catch {
      setToast(`✗ ${localizeApiError(lang, undefined, "dashboard")}`);
      return { ok: false };
    } finally {
      setBusy("");
    }
  }

  async function attachVideo(lessonId: string, lang: VideoLang, reference: string, replace = false) {
    const source = parseVideoSource(reference);
    if (!source) {
      setUploadError(tr("رابط فيديو غير صالح — الصق رابط Google Drive أو رابط/معرّف Bunny"));
      return false;
    }
    setUploadError("");
    return (await run("attachVideo", { lessonId, lang, videoRef: encodeVideoRef(source), ...(replace ? { replace: true } : {}) }, "تم ربط الفيديو")).ok;
  }

  /** يرفع ملف الفيديو من جهاز الأدمن ويُربطه بالدرس (بدون رابط خارجي). */
  async function uploadVideoFile(lessonId: string, videoLang: VideoLang, file: File, replace = false) {
    setBusy("uploadVideo");
    setToast("");
    setUploadError("");
    try {
      const query = new URLSearchParams({ lessonId, lang: videoLang, ...(replace ? { replace: "true" } : {}) });
      const response = await fetch(`/api/admin/video-upload?${query.toString()}`, {
        method: "POST",
        headers: { "Content-Type": file.type || "video/mp4" },
        body: file,
      });
      const result = await readApiResponse(response, (body) => body.ok === true);
      if (!result.ok) {
        setToast(`✗ ${localizeApiError(lang, result.error, "dashboard")}`);
        return false;
      }
      setToast(tr("تم رفع الفيديو ✓"));
      router.refresh();
      return true;
    } catch {
      setToast(`✗ ${localizeApiError(lang, undefined, "dashboard")}`);
      return false;
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="container dash-ui" style={{ padding: "28px 20px 70px" }}>
      <div className="admin-page-head" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <h1 className="section-title" style={{ margin: 0 }}>{tr("إدارة المحتوى")}</h1>
        <span style={{ flex: 1 }} />
        <LocalizedLink className="btn btn-outline btn-sm" href="/dash">← {tr("لوحة التحكم")}</LocalizedLink>
      </div>
      {toast && <div role="status" className="card pad" style={{ marginBottom: 14 }}>{toast}</div>}

      <div className="card pad" style={{ marginBottom: 18 }}>
        <h3 className="font-head" style={{ marginBottom: 10 }}>🎬 {tr("رفع فيديو")}</h3>
        <p className="muted" style={{ margin: "0 0 10px", fontSize: 13 }}>
          {tr("تظهر فقط الدروس التي لا تحتوي فيديو بهذه اللغة. لإضافة لغة أخرى اخترها من القائمة.")}
        </p>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <select className="select" value={uploadLang} onChange={(event) => { setUploadLang(event.target.value as VideoLang); setUploadLesson(""); }}>
            <option value="ar">{tr("عربي")}</option>
            <option value="en">EN</option>
            <option value="zh">ZH</option>
          </select>
          <select className="select" value={uploadLesson} onChange={(event) => setUploadLesson(event.target.value)}>
            <option value="">{tr("اختر الدرس من الشجرة")}</option>
            {missing.map((lesson) => <option key={lesson.id} value={lesson.id}>{label(lesson)}</option>)}
          </select>
          <input className="input" dir="ltr" placeholder={tr("رابط Google Drive أو رابط/معرّف Bunny")} value={uploadRef} onChange={(event) => { setUploadRef(event.target.value); setUploadError(""); }} />
          <button className="btn btn-primary" disabled={!uploadLesson || !uploadRef.trim() || busy === "attachVideo"} onClick={async () => {
            if (await attachVideo(uploadLesson, uploadLang, uploadRef)) { setUploadRef(""); setUploadLesson(""); }
          }}>🔗 {tr("ربط فيديو")}</button>
        </div>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginTop: 10, alignItems: "center" }}>
          <label className="btn btn-outline" style={{ cursor: uploadLesson ? "pointer" : "not-allowed", opacity: uploadLesson ? 1 : 0.6 }}>
            ⬆️ {uploadFile ? uploadFile.name : tr("اختيار ملف الفيديو من جهازك")}
            <input type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg" style={{ display: "none" }} disabled={!uploadLesson} onChange={(event) => { setUploadFile(event.target.files?.[0] || null); setUploadError(""); }} />
          </label>
          <button className="btn btn-primary" disabled={!uploadLesson || !uploadFile || busy === "uploadVideo"} onClick={async () => {
            if (!uploadFile) return;
            if (await uploadVideoFile(uploadLesson, uploadLang, uploadFile)) { setUploadFile(null); setUploadLesson(""); }
          }}>⬆️ {busy === "uploadVideo" ? tr("جارٍ الرفع…") : tr("رفع الفيديو")}</button>
        </div>
        <p className="muted" style={{ margin: "8px 0 0", fontSize: 12 }}>{tr("MP4 أو WebM أو MOV — الحد 100MB.")}</p>
        {missing.length === 0 && <p className="muted" style={{ margin: "10px 0 0", fontSize: 13 }}>{tr("لا توجد دروس ناقصة لهذه اللغة.")}</p>}
        {uploadError && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: "8px 0 0" }}>{uploadError}</p>}
      </div>

      <div className="grid" style={{ gap: 18 }}>
        {courses.map((course) => {
          const courseLevels = levels.filter((level) => level.course_id === course.id).sort((a, b) => a.sort - b.sort);
          const published = course.is_published;
          return (
            <div key={course.id} className="card pad">
              <div className="admin-card-head" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                <strong className="font-head" style={{ fontSize: 18 }}>{localizedField(lang, { ar: course.title_ar, en: course.title_en, zh: course.title_zh })}</strong>
                <span className={`chip ${published ? "chip-gold" : "chip-lock"}`}>{published ? tr("منشور") : tr("مسودة")}</span>
                <span style={{ flex: 1 }} />
                <button className={`btn btn-sm ${published ? "btn-outline" : "btn-primary"}`} disabled={busy === "setCoursePublished"} onClick={() => run("setCoursePublished", { id: course.id, is_published: !published }, published ? "تم إلغاء النشر" : "تم النشر")}>
                  {published ? tr("إلغاء النشر") : tr("نشر")}
                </button>
              </div>

              <AddLevel courseId={course.id} nextSort={nextSort(courseLevels)} run={run} busy={busy} />

              <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
                {courseLevels.map((level) => {
                  const levelLessons = lessons.filter((lesson) => lesson.level_id === level.id).sort((a, b) => a.sort - b.sort);
                  return (
                    <div key={level.id} style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 12 }}>
                      <div className="admin-level-head" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <strong>{localizedField(lang, { ar: level.title_ar, en: level.title_en, zh: level.title_zh })}</strong>
                        <span className="chip" style={{ fontSize: 11 }}>{levelLessons.length} {tr("دروس")}</span>
                        <span style={{ flex: 1 }} />
                        <button className="btn btn-outline btn-sm" disabled={busy === "moveContent"} onClick={() => run("moveContent", { entity: "level", id: level.id, direction: "up" }, "تم التحريك")}>↑</button>
                        <button className="btn btn-outline btn-sm" disabled={busy === "moveContent"} onClick={() => run("moveContent", { entity: "level", id: level.id, direction: "down" }, "تم التحريك")}>↓</button>
                        <button className="btn btn-danger btn-sm" disabled={busy === "deleteLevel"} onClick={() => { if (window.confirm(tr("حذف المستوى وكل دروسه؟"))) void run("deleteLevel", { id: level.id }, "تم الحذف"); }}>{tr("حذف")}</button>
                      </div>

                      <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
                        {SUBSECTION_ORDER.map((subsection) => {
                          const entries = levelLessons.filter((lesson) => lesson.subsection === subsection);
                          if (!entries.length) return null;
                          return (
                            <div key={subsection} style={{ display: "grid", gap: 6 }}>
                              <span className="chip" style={{ width: "fit-content", fontSize: 11 }}>{tr(SUBSECTION_COPY[subsection])}</span>
                              {entries.map((lesson) => (
                                <LessonRow key={lesson.id} lesson={lesson} videos={videos.filter((video) => video.lesson_id === lesson.id)} run={run} busy={busy} attachVideo={attachVideo} uploadVideoFile={uploadVideoFile} />
                              ))}
                            </div>
                          );
                        })}
                      </div>

                      <AddLesson levelId={level.id} nextSort={nextSort(levelLessons)} run={run} busy={busy} />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AddLevel({ courseId, nextSort: sort, run, busy }: { courseId: string; nextSort: number; run: Run; busy: string }) {
  const { tr } = useLang();
  const [title, setTitle] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleZh, setTitleZh] = useState("");
  const [descAr, setDescAr] = useState("");
  const [descEn, setDescEn] = useState("");
  const [descZh, setDescZh] = useState("");
  return (
    <div className="admin-form-row" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder={tr("اسم المستوى الجديد")} value={title} onChange={(event) => setTitle(event.target.value)} />
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="New level title (EN)" value={titleEn} onChange={(event) => setTitleEn(event.target.value)} />
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="新阶段名称 (ZH)" value={titleZh} onChange={(event) => setTitleZh(event.target.value)} />
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder={tr("وصف المستوى")} value={descAr} onChange={(event) => setDescAr(event.target.value)} />
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Level description (EN)" value={descEn} onChange={(event) => setDescEn(event.target.value)} />
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="阶段描述 (ZH)" value={descZh} onChange={(event) => setDescZh(event.target.value)} />
      <button className="btn btn-accent" disabled={!title || busy === "upsertLevel"} onClick={async () => {
        const result = await run("upsertLevel", { courseId, title_ar: title, title_en: titleEn || null, title_zh: titleZh || null, description_ar: descAr || null, description_en: descEn || null, description_zh: descZh || null, sort, relation: "sequential" }, "تمت إضافة المستوى");
        if (result.ok) { setTitle(""); setTitleEn(""); setTitleZh(""); setDescAr(""); setDescEn(""); setDescZh(""); }
      }}>{tr("➕ مستوى")}</button>
      <span className="chip" style={{ fontSize: 11 }}>{tr("ترتيب")}: {sort}</span>
    </div>
  );
}

function AddLesson({ levelId, nextSort: sort, run, busy }: { levelId: string; nextSort: number; run: Run; busy: string }) {
  const { tr } = useLang();
  const [form, setForm] = useState<Row>({ subsection: "exercises", kind: "video" });
  return (
    <div className="admin-form-row" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder={tr("عنوان الدرس")} value={form.title_ar || ""} onChange={(event) => setForm({ ...form, title_ar: event.target.value })} />
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="Lesson title (EN)" value={form.title_en || ""} onChange={(event) => setForm({ ...form, title_en: event.target.value })} />
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="课时标题 (ZH)" value={form.title_zh || ""} onChange={(event) => setForm({ ...form, title_zh: event.target.value })} />
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder={tr("نص الدرس")} value={form.body_ar || ""} onChange={(event) => setForm({ ...form, body_ar: event.target.value })} />
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="Lesson text (EN)" value={form.body_en || ""} onChange={(event) => setForm({ ...form, body_en: event.target.value })} />
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="课时正文 (ZH)" value={form.body_zh || ""} onChange={(event) => setForm({ ...form, body_zh: event.target.value })} />
      <select className="select" style={{ maxWidth: 160 }} value={form.subsection} onChange={(event) => setForm({ ...form, subsection: event.target.value })}>
        {SUBSECTION_ORDER.map((key) => <option key={key} value={key}>{tr(SUBSECTION_COPY[key])}</option>)}
      </select>
      <select className="select" style={{ maxWidth: 130 }} value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
        <option value="video">{tr("فيديو")}</option>
        <option value="drive">{tr("رابط درايف")}</option>
        <option value="text">{tr("نص")}</option>
      </select>
      <button className="btn btn-primary btn-sm" disabled={!form.title_ar || busy === "upsertLesson"} onClick={async () => {
        const result = await run("upsertLesson", { ...form, levelId, sort }, "تمت إضافة الدرس");
        if (result.ok) setForm({ subsection: "exercises", kind: "video" });
      }}>{tr("➕ درس")}</button>
    </div>
  );
}

function LessonRow({ lesson, videos, run, busy, attachVideo, uploadVideoFile }: {
  lesson: Lesson;
  videos: Array<{ id: string; lesson_id: string; lang: VideoLang; bunny_video_id: string }>;
  run: Run;
  busy: string;
  attachVideo: (lessonId: string, lang: VideoLang, reference: string, replace?: boolean) => Promise<boolean>;
  uploadVideoFile: (lessonId: string, lang: VideoLang, file: File, replace?: boolean) => Promise<boolean>;
}) {
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Row>({
    title_ar: lesson.title_ar,
    title_en: lesson.title_en || "",
    title_zh: lesson.title_zh || "",
    body_ar: lesson.body_ar || "",
    body_en: lesson.body_en || "",
    body_zh: lesson.body_zh || "",
    subsection: lesson.subsection,
    kind: lesson.kind,
    drive_url: lesson.drive_url || "",
    is_free_preview: lesson.is_free_preview,
  });
  const [attachLang, setAttachLang] = useState<VideoLang>(() => (!videos.some((video) => video.lang === "ar") ? "ar" : !videos.some((video) => video.lang === "en") ? "en" : "zh"));
  const [attachRef, setAttachRef] = useState("");
  const [attachFile, setAttachFile] = useState<File | null>(null);
  const state = lessonContentState(lesson, videos);

  return (
    <div style={{ display: "grid", gap: 6, padding: "8px 10px", borderRadius: 10, background: "var(--primary-soft)" }}>
      <div className="admin-lesson-head" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span className="admin-lesson-title" title={`${localizedField("ar", { ar: lesson.title_ar, en: lesson.title_en })}${lesson.title_en ? ` · ${lesson.title_en}` : ""}`} style={{ flex: 1, fontSize: 14 }}>
          {localizedField("ar", { ar: lesson.title_ar, en: lesson.title_en })}
          <span className="muted" style={{ fontSize: 12 }}>{lesson.title_en ? ` · ${lesson.title_en}` : ""}</span>
        </span>
        <span className="admin-lesson-badges" style={{ display: "contents" }}>
          {state.upcoming ? <span className="chip chip-lock" style={{ fontSize: 10.5 }}>⏳ {tr("قادم")}</span> : <span className="chip chip-gold" style={{ fontSize: 10.5 }}>{tr("متاح")}</span>}
          {state.hasAr && <span className="chip" style={{ fontSize: 10.5 }}>AR</span>}
          {state.hasEn && <span className="chip" style={{ fontSize: 10.5 }}>EN</span>}
          {state.hasZh && <span className="chip" style={{ fontSize: 10.5 }}>ZH</span>}
        </span>
        <span className="admin-lesson-actions" style={{ display: "contents" }}>
          <button className="btn btn-outline btn-sm" onClick={() => setOpen(!open)}>{open ? tr("إغلاق") : tr("تعديل")}</button>
          <button className="btn btn-outline btn-sm" disabled={busy === "moveContent"} onClick={() => run("moveContent", { entity: "lesson", id: lesson.id, direction: "up" }, "تم التحريك")}>↑</button>
          <button className="btn btn-outline btn-sm" disabled={busy === "moveContent"} onClick={() => run("moveContent", { entity: "lesson", id: lesson.id, direction: "down" }, "تم التحريك")}>↓</button>
          <button className="btn btn-danger btn-sm" disabled={busy === "deleteLesson"} onClick={() => { if (window.confirm(tr("حذف الدرس؟"))) void run("deleteLesson", { id: lesson.id }, "تم الحذف"); }}>{tr("حذف")}</button>
        </span>
      </div>

      {videos.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {videos.map((video) => (
            <span key={video.id} className="chip" style={{ fontSize: 10.5 }}>
              🎬 {video.lang.toUpperCase()}
              <button className="btn btn-ghost btn-sm" style={{ padding: "0 4px", fontSize: 11 }} disabled={busy === "detachVideo"} onClick={() => { if (window.confirm(tr("حذف الفيديو؟"))) void run("detachVideo", { lessonId: lesson.id, lang: video.lang }, "تم الحذف"); }}>✕</button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div style={{ display: "grid", gap: 8, padding: 10, border: "1px dashed var(--border)", borderRadius: 10, background: "var(--surface)" }}>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            <input className="input" placeholder={tr("عنوان الدرس (عربي)")} value={form.title_ar} onChange={(event) => setForm({ ...form, title_ar: event.target.value })} />
            <input className="input" placeholder="Lesson title (EN)" value={form.title_en} onChange={(event) => setForm({ ...form, title_en: event.target.value })} />
            <input className="input" placeholder="课时标题 (ZH)" value={form.title_zh} onChange={(event) => setForm({ ...form, title_zh: event.target.value })} />
            <input className="input" placeholder={tr("نص الدرس")} value={form.body_ar} onChange={(event) => setForm({ ...form, body_ar: event.target.value })} />
            <input className="input" placeholder="Lesson text (EN)" value={form.body_en} onChange={(event) => setForm({ ...form, body_en: event.target.value })} />
            <input className="input" placeholder="课时正文 (ZH)" value={form.body_zh} onChange={(event) => setForm({ ...form, body_zh: event.target.value })} />
            <select className="select" value={form.subsection} onChange={(event) => setForm({ ...form, subsection: event.target.value })}>
              {SUBSECTION_ORDER.map((key) => <option key={key} value={key}>{tr(SUBSECTION_COPY[key])}</option>)}
            </select>
            <select className="select" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
              <option value="video">{tr("فيديو")}</option>
              <option value="drive">{tr("رابط درايف")}</option>
              <option value="text">{tr("نص")}</option>
            </select>
            <input className="input" placeholder={tr("رابط Drive (اختياري)")} value={form.drive_url} onChange={(event) => setForm({ ...form, drive_url: event.target.value })} />
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={!!form.is_free_preview} onChange={(event) => setForm({ ...form, is_free_preview: event.target.checked })} /> {tr("معاينة مجانية")}</label>
          </div>
          <button className="btn btn-primary btn-sm" style={{ width: "fit-content" }} disabled={busy === "upsertLesson" || !String(form.title_ar).trim()} onClick={() => run("upsertLesson", {
            ...form,
            id: lesson.id,
            levelId: lesson.level_id,
            title_en: form.title_en || null,
            title_zh: form.title_zh || null,
            drive_url: form.drive_url || null,
            sort: lesson.sort,
            body_ar: form.body_ar || null,
            body_en: form.body_en || null,
            body_zh: form.body_zh || null,
            langs: lesson.langs || null,
          }, "تم حفظ الدرس")}>{tr("حفظ الدرس")}</button>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <select className="select" style={{ maxWidth: 100 }} value={attachLang} onChange={(event) => setAttachLang(event.target.value as VideoLang)}>
              <option value="ar">{tr("عربي")}</option>
              <option value="en">EN</option>
              <option value="zh">ZH</option>
            </select>
            <input className="input" style={{ flex: 1, minWidth: 180 }} dir="ltr" placeholder={tr("رابط Google Drive أو رابط/معرّف Bunny")} value={attachRef} onChange={(event) => setAttachRef(event.target.value)} />
            <button className="btn btn-outline btn-sm" disabled={!attachRef.trim() || busy === "attachVideo"} onClick={async () => {
              const exists = videos.some((video) => video.lang === attachLang);
              if (exists && !window.confirm(tr("يوجد فيديو لهذه اللغة. استبداله؟"))) return;
              if (await attachVideo(lesson.id, attachLang, attachRef, exists)) setAttachRef("");
            }}>{videos.some((video) => video.lang === attachLang) ? "♻️" : "🔗"} {tr("ربط فيديو")}</button>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
              ⬆️ {attachFile ? attachFile.name : tr("ملف من جهازك")}
              <input type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg" style={{ display: "none" }} onChange={(event) => setAttachFile(event.target.files?.[0] || null)} />
            </label>
            <button className="btn btn-primary btn-sm" disabled={!attachFile || busy === "uploadVideo"} onClick={async () => {
              if (!attachFile) return;
              const exists = videos.some((video) => video.lang === attachLang);
              if (exists && !window.confirm(tr("يوجد فيديو لهذه اللغة. استبداله؟"))) return;
              if (await uploadVideoFile(lesson.id, attachLang, attachFile, exists)) setAttachFile(null);
            }}>⬆️ {busy === "uploadVideo" ? tr("جارٍ الرفع…") : tr("رفع الملف")}</button>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>{tr("كل لغة فيديو منفصل. الدرس المرفوع بلغة لا يظهر في قائمة الرفع لنفس اللغة، لكن يمكن إضافة اللغة الأخرى في أي وقت.")}</p>
        </div>
      )}
    </div>
  );
}
