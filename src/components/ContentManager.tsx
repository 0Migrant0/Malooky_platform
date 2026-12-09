"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { localizedField, localizeApiError } from "@/lib/i18n";
import { readApiResponse } from "@/lib/client-api";
import { parseBunnyVideoId } from "@/lib/video";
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
  const [uploadError, setUploadError] = useState("");

  const label = (lesson: Lesson) => {
    const level = levels.find((item) => item.id === lesson.level_id);
    const course = level ? courses.find((item) => item.id === level.course_id) : null;
    const parts = [course ? localizedField(lang, { ar: course.title_ar, en: course.title_en }) : "", level ? localizedField(lang, { ar: level.title_ar, en: level.title_en }) : ""].filter(Boolean);
    return `${parts.join(" / ")}${parts.length ? " / " : ""}${localizedField(lang, { ar: lesson.title_ar, en: lesson.title_en })}`;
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
    const videoId = parseBunnyVideoId(reference);
    if (!videoId) {
      setUploadError(tr("رابط فيديو غير صالح — الصق رابط الفيديو أو معرّفه"));
      return false;
    }
    setUploadError("");
    return (await run("attachVideo", { lessonId, lang, bunnyVideoId: videoId, ...(replace ? { replace: true } : {}) }, "تم ربط الفيديو")).ok;
  }

  return (
    <div className="container" style={{ padding: "28px 20px 70px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <h1 className="section-title" style={{ margin: 0 }}>{tr("إدارة المحتوى")}</h1>
        <span style={{ flex: 1 }} />
        <a className="btn btn-outline btn-sm" href="/dash">← {tr("لوحة التحكم")}</a>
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
          </select>
          <select className="select" value={uploadLesson} onChange={(event) => setUploadLesson(event.target.value)}>
            <option value="">{tr("اختر الدرس من الشجرة")}</option>
            {missing.map((lesson) => <option key={lesson.id} value={lesson.id}>{label(lesson)}</option>)}
          </select>
          <input className="input" dir="ltr" placeholder={tr("رابط الفيديو أو Bunny Video ID")} value={uploadRef} onChange={(event) => { setUploadRef(event.target.value); setUploadError(""); }} />
          <button className="btn btn-primary" disabled={!uploadLesson || !uploadRef.trim() || busy === "attachVideo"} onClick={async () => {
            if (await attachVideo(uploadLesson, uploadLang, uploadRef)) { setUploadRef(""); setUploadLesson(""); }
          }}>🔗 {tr("ربط فيديو")}</button>
        </div>
        {missing.length === 0 && <p className="muted" style={{ margin: "10px 0 0", fontSize: 13 }}>{tr("لا توجد دروس ناقصة لهذه اللغة.")}</p>}
        {uploadError && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: "8px 0 0" }}>{uploadError}</p>}
      </div>

      <div className="grid" style={{ gap: 18 }}>
        {courses.map((course) => {
          const courseLevels = levels.filter((level) => level.course_id === course.id).sort((a, b) => a.sort - b.sort);
          const published = course.is_published;
          return (
            <div key={course.id} className="card pad">
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                <strong className="font-head" style={{ fontSize: 18 }}>{localizedField(lang, { ar: course.title_ar, en: course.title_en })}</strong>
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
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <strong>{localizedField(lang, { ar: level.title_ar, en: level.title_en })}</strong>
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
                                <LessonRow key={lesson.id} lesson={lesson} videos={videos.filter((video) => video.lesson_id === lesson.id)} run={run} busy={busy} attachVideo={attachVideo} />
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
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder={tr("اسم المستوى الجديد")} value={title} onChange={(event) => setTitle(event.target.value)} />
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="New level title (EN)" value={titleEn} onChange={(event) => setTitleEn(event.target.value)} />
      <button className="btn btn-accent" disabled={!title || busy === "upsertLevel"} onClick={async () => {
        const result = await run("upsertLevel", { courseId, title_ar: title, title_en: titleEn || null, sort, relation: "sequential" }, "تمت إضافة المستوى");
        if (result.ok) { setTitle(""); setTitleEn(""); }
      }}>{tr("➕ مستوى")}</button>
      <span className="chip" style={{ fontSize: 11 }}>{tr("ترتيب")}: {sort}</span>
    </div>
  );
}

function AddLesson({ levelId, nextSort: sort, run, busy }: { levelId: string; nextSort: number; run: Run; busy: string }) {
  const { tr } = useLang();
  const [form, setForm] = useState<Row>({ subsection: "exercises", kind: "video" });
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder={tr("عنوان الدرس")} value={form.title_ar || ""} onChange={(event) => setForm({ ...form, title_ar: event.target.value })} />
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="Lesson title (EN)" value={form.title_en || ""} onChange={(event) => setForm({ ...form, title_en: event.target.value })} />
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

function LessonRow({ lesson, videos, run, busy, attachVideo }: {
  lesson: Lesson;
  videos: Array<{ id: string; lesson_id: string; lang: VideoLang; bunny_video_id: string }>;
  run: Run;
  busy: string;
      attachVideo: (lessonId: string, lang: VideoLang, reference: string, replace?: boolean) => Promise<boolean>;
}) {
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Row>({
    title_ar: lesson.title_ar,
    title_en: lesson.title_en || "",
    subsection: lesson.subsection,
    kind: lesson.kind,
    drive_url: lesson.drive_url || "",
    is_free_preview: lesson.is_free_preview,
  });
  const [attachLang, setAttachLang] = useState<VideoLang>(videos.some((video) => video.lang === "ar") ? "en" : "ar");
  const [attachRef, setAttachRef] = useState("");
  const state = lessonContentState(lesson, videos);

  return (
    <div style={{ display: "grid", gap: 6, padding: "8px 10px", borderRadius: 10, background: "var(--primary-soft)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ flex: 1, fontSize: 14 }}>
          {localizedField("ar", { ar: lesson.title_ar, en: lesson.title_en })}
          <span className="muted" style={{ fontSize: 12 }}>{lesson.title_en ? ` · ${lesson.title_en}` : ""}</span>
        </span>
        {state.upcoming ? <span className="chip chip-lock" style={{ fontSize: 10.5 }}>⏳ {tr("قادم")}</span> : <span className="chip chip-gold" style={{ fontSize: 10.5 }}>{tr("متاح")}</span>}
        {state.hasAr && <span className="chip" style={{ fontSize: 10.5 }}>AR</span>}
        {state.hasEn && <span className="chip" style={{ fontSize: 10.5 }}>EN</span>}
        <button className="btn btn-outline btn-sm" onClick={() => setOpen(!open)}>{open ? tr("إغلاق") : tr("تعديل")}</button>
        <button className="btn btn-outline btn-sm" disabled={busy === "moveContent"} onClick={() => run("moveContent", { entity: "lesson", id: lesson.id, direction: "up" }, "تم التحريك")}>↑</button>
        <button className="btn btn-outline btn-sm" disabled={busy === "moveContent"} onClick={() => run("moveContent", { entity: "lesson", id: lesson.id, direction: "down" }, "تم التحريك")}>↓</button>
        <button className="btn btn-danger btn-sm" disabled={busy === "deleteLesson"} onClick={() => { if (window.confirm(tr("حذف الدرس؟"))) void run("deleteLesson", { id: lesson.id }, "تم الحذف"); }}>{tr("حذف")}</button>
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
            drive_url: form.drive_url || null,
            sort: lesson.sort,
            body_ar: lesson.body_ar || null,
            body_en: lesson.body_en || null,
            langs: lesson.langs || null,
          }, "تم حفظ الدرس")}>{tr("حفظ الدرس")}</button>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <select className="select" style={{ maxWidth: 100 }} value={attachLang} onChange={(event) => setAttachLang(event.target.value as VideoLang)}>
              <option value="ar">{tr("عربي")}</option>
              <option value="en">EN</option>
            </select>
            <input className="input" style={{ flex: 1, minWidth: 180 }} dir="ltr" placeholder={tr("رابط الفيديو أو Bunny Video ID")} value={attachRef} onChange={(event) => setAttachRef(event.target.value)} />
            <button className="btn btn-outline btn-sm" disabled={!attachRef.trim() || busy === "attachVideo"} onClick={async () => {
              const exists = videos.some((video) => video.lang === attachLang);
              if (exists && !window.confirm(tr("يوجد فيديو لهذه اللغة. استبداله؟"))) return;
              if (await attachVideo(lesson.id, attachLang, attachRef, exists)) setAttachRef("");
            }}>{videos.some((video) => video.lang === attachLang) ? "♻️" : "🔗"} {tr("ربط فيديو")}</button>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>{tr("كل لغة فيديو منفصل. الدرس المرفوع بلغة لا يظهر في قائمة الرفع لنفس اللغة، لكن يمكن إضافة اللغة الأخرى في أي وقت.")}</p>
        </div>
      )}
    </div>
  );
}
