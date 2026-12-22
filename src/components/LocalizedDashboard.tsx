"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { localizeApiError, localizedField, type VideoLang } from "@/lib/i18n";
import { readApiResponse } from "@/lib/client-api";
import { money, fmtDate, stars } from "@/lib/ui";
import { encodeVideoRef, parseVideoSource } from "@/lib/video";
import type { Course, Lesson, Level } from "@/lib/types";
import DashboardOrders from "@/components/DashboardOrders";
import DashboardPackages from "@/components/DashboardPackages";
import DashboardCoupons from "@/components/DashboardCoupons";
import DashboardConsults from "@/components/DashboardConsults";
import LocalizedLink from "@/components/LocalizedLink";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

/** يحوّل سعر الدولار المُدخل (مثل 99 أو 99.5) إلى سنتات، أو null إذا كان فارغاً، وNaN إذا كان غير صالح. */
function dollarsToCents(value: unknown): number | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return NaN;
  return Math.round(Number(text) * 100);
}

/** يعرض السعر المخزّن بالسنتات كدولار داخل حقل الإدخال. */
function centsToDollars(cents: number | null | undefined): string {
  if (cents == null) return "";
  return String(cents / 100);
}
const TAB_COPY = { overview: "نظرة عامة", courses: "الكورسات", students: "الطلاب", orders: "طلبات الدفع", packages: "الباقات", coupons: "الخصومات", payments: "طرق الدفع", content: "المحتوى التشويقي", contentmgmt: "إدارة المحتوى", consults: "الاستشارات", donations: "التبرعات", audit: "سجل التغييرات" } as const;
const ACTION_COPY: Record<string, string> = {
  setRole: "تغيير دور مستخدم", grant: "منح وصول", revoke: "سحب وصول", upsertCourse: "حفظ كورس", setCoursePublished: "تغيير حالة نشر كورس", upsertLevel: "حفظ مستوى", deleteLevel: "حذف مستوى", upsertLesson: "حفظ درس", deleteLesson: "حذف درس", approveOrder: "قبول طلب تحويل", rejectOrder: "رفض طلب تحويل", upsertPackage: "حفظ باقة", deletePackage: "حذف باقة", upsertCoupon: "حفظ كوبون", deleteCoupon: "حذف كوبون", togglePaymentMethod: "تغيير طريقة دفع", savePaymentInstructions: "تحديث تعليمات الدفع", upsertTestimonial: "حفظ تقييم", deleteTestimonial: "حذف تقييم", upsertTopStudent: "حفظ طالب مميز", deleteTopStudent: "حذف طالب مميز", upsertWork: "حفظ عمل طالب", deleteWork: "حذف عمل طالب", upsertFaq: "حفظ سؤال شائع", deleteFaq: "حذف سؤال شائع", setConsultStatus: "تحديث استشارة", setVip: "تحديث جلسة VIP", attachVideo: "ربط فيديو", createUser: "إنشاء مستخدم", setCouponStatus: "تغيير حالة كوبون", detachVideo: "حذف فيديو", moveContent: "تحريك محتوى", upsertConsultationType: "حفظ نوع استشارة", deleteConsultationType: "حذف نوع استشارة", createConsultationSlots: "إضافة مواعيد", deleteConsultationSlot: "حذف موعد", setConsultationSlotStatus: "تغيير حالة موعد", setBookingStatus: "تحديث حجز استشارة",
};

async function act(action: string, payload: Row = {}): Promise<{ ok: boolean; error?: unknown; data?: any }> {
  const response = await fetch("/api/admin/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, payload }) });
  const result = await readApiResponse(response, (data) => data.ok === true || data.received === true);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, data: result.data };
}

export default function LocalizedDashboard({ me, data }: { me: { id: string; email: string }; data: Row }) {
  const [tab, setTab] = useState<string>("overview");
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const actionQueue = useRef<Promise<unknown>>(Promise.resolve());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  const { tr, lang } = useLang();
  function flash(message: string, autoClear = true) {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = autoClear ? setTimeout(() => setToast(""), 2600) : null;
  }
  // Actions run through a serial queue: a save fired while another is in
  // flight waits its turn instead of being silently dropped (rapid Tab editing).
  async function run(action: string, payload?: Row, successSource?: string) {
    const task = actionQueue.current.then(async () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast("");
      setBusy(action);
      let result: Awaited<ReturnType<typeof act>>;
      try { result = await act(action, payload); }
      catch { result = { ok: false, error: undefined }; }
      finally { setBusy(""); }
      if (result.ok) {
        const warning = result.data?.auditWarning;
        flash(warning ? tr("تم الحفظ، لكن تعذّر تسجيله في سجل التغييرات") : successSource ? tr(successSource) : tr("تم الحفظ ✓"));
        router.refresh();
      } else flash(`✗ ${localizeApiError(lang, result.error, "dashboard")}`, false);
      return result;
    });
    actionQueue.current = task.catch(() => undefined);
    return task;
  }
  const stats = useMemo(() => {
    const students = (data.profiles as Row[]).filter((profile) => profile.role === "student");
    const pendingOrders = (data.orders as Row[]).filter((order) => order.status === "pending");
    const revenue = (data.orders as Row[]).filter((order) => order.status === "approved").reduce((total, order) => total + (order.amount || 0), 0);
    const donationsTotal = (data.donations as Row[]).reduce((total, donation) => total + (donation.amount_cents || 0), 0);
    return { students, pendingOrders, revenue, donationsTotal };
  }, [data]);

  return <div className="container dash-ui" style={{ padding: "28px 20px 70px" }}><div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: 20 }}><h1 className="section-title" style={{ margin: 0 }}>{tr("لوحة التحكم")}</h1><span className="chip chip-accent">{me.email}</span>{typeof document !== "undefined" && toast && createPortal(<span className="chip" role={toast.startsWith("✗") ? "alert" : "status"} aria-live="polite" style={{ position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", zIndex: 70, maxWidth: "min(92vw, 560px)", boxShadow: "0 6px 24px rgba(0,0,0,0.18)", background: "var(--surface, #fff)" }}>{toast}</span>, document.body)}</div><div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8, marginBottom: 20 }}>{Object.entries(TAB_COPY).map(([key, source]) => <button key={key} className={`btn btn-sm ${tab === key ? "btn-primary" : "btn-outline"}`} style={{ whiteSpace: "nowrap" }} onClick={() => setTab(key)}>{tr(source)}{key === "orders" && stats.pendingOrders.length > 0 && <span style={{ background: "var(--accent)", color: "#fff", borderRadius: 999, padding: "0 7px", fontSize: 11, marginInlineStart: 6 }}>{stats.pendingOrders.length}</span>}</button>)}</div>{tab === "overview" && <Overview data={data} stats={stats} />}{tab === "courses" && <CoursesTab data={data} run={run} busy={busy} />}{tab === "students" && <StudentsTab data={data} run={run} busy={busy} />}{tab === "orders" && <DashboardOrders data={data} run={run} busy={busy} />}{tab === "packages" && <DashboardPackages data={data} run={run} busy={busy} />}{tab === "coupons" && <DashboardCoupons data={data} run={run} busy={busy} />}{tab === "contentmgmt" && <ContentManagerLink />}{tab === "payments" && <PaymentsTab data={data} run={run} busy={busy} />}{tab === "content" && <ContentTab data={data} run={run} busy={busy} />}{tab === "consults" && <DashboardConsults />}{tab === "donations" && <DonationsTab data={data} stats={stats} />}{tab === "audit" && <AuditTab data={data} tr={tr} />}</div>;
}

function Overview({ data, stats }: { data: Row; stats: { students: Row[]; pendingOrders: Row[]; revenue: number; donationsTotal: number } }) {
  const { tr } = useLang();
  const courses = data.courses as Course[];
  const main = courses.filter((course) => course.kind === "main");
  const single = main.length === 1;
  return <div className="grid grid-2"><div className="card pad"><h3 className="font-head" style={{ marginBottom: 14 }}>{tr("إحصائيات سريعة")}</h3><div className="admin-stat-list" style={{ display: "grid", gap: 10, fontSize: 15 }}><div>👥 {tr("طلاب:")} <strong>{stats.students.length}</strong></div><div>📚 {tr("الكورسات:")} <strong>{main.length}</strong> {single && <span className="chip" style={{ fontSize: 11 }}>{tr("وضع الكورس الواحد")}</span>}</div><div>🎓 {tr("المستويات:")} <strong>{(data.levels as Row[]).length}</strong></div><div>🎬 {tr("الدروس:")} <strong>{(data.lessons as Row[]).length}</strong></div><div>⏳ {tr("طلبات معلّقة:")} <strong>{stats.pendingOrders.length}</strong></div><div>🎁 {tr("التبرعات:")} <strong>{money(stats.donationsTotal)}</strong></div></div></div><div className="card pad"><h3 className="font-head" style={{ marginBottom: 14 }}>{tr("طلبات تحتاج موافقتك")}</h3>{stats.pendingOrders.length === 0 ? <p className="muted" style={{ margin: 0 }}>{tr("لا يوجد طلبات معلّقة ✓")}</p> : <div style={{ display: "grid", gap: 8 }}>{stats.pendingOrders.slice(0, 5).map((order) => <div key={order.id} className="admin-stat-row" style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}><span>{order.full_name || order.email}</span><a className="chip" href={order.proof_url} target="_blank" rel="noreferrer">{tr("الإثبات")}</a></div>)}</div>}</div><div className="card pad" style={{ gridColumn: "1/-1" }}><h3 className="font-head" style={{ marginBottom: 10 }}>{tr("وضع الكورس الواحد / المتعدد")}</h3><p className="muted" style={{ margin: 0, fontSize: 14.5 }}>{tr(single ? "يوجد كورس رئيسي واحد — الواجهة تعرضه مباشرة دون تحليلات أو «الأكثر مشاهدة». عند إضافة كورس ثانٍ ستتحول الواجهة تلقائياً لشبكة كورسات مع شارات «جديد» والرواج." : "يوجد أكثر من كورس — الواجهة تعرض شبكة كورسات مع شارة «جديد» وإحصاءات الرواج.")}</p></div></div>;
}

function CoursesTab({ data, run, busy }: { data: Row; run: (action: string, payload?: Row, success?: string) => Promise<any>; busy: string }) {
  const { lang, tr } = useLang(); const courses = data.courses as Course[]; const levels = data.levels as Level[]; const lessons = data.lessons as Lesson[]; const videos = data.lessonVideos as Row[];
  const [openCourse, setOpenCourse] = useState<string | null>(courses[0]?.id || null); const [form, setForm] = useState<Row>({}); const [editLesson, setEditLesson] = useState<string | null>(null); const [priceError, setPriceError] = useState("");
  const shown = (row: { title_ar: string; title_en: string | null; title_zh?: string | null }) => localizedField(lang, { ar: row.title_ar, en: row.title_en, zh: row.title_zh });

  return <div className="grid" style={{ gap: 18 }}><div className="card pad"><h3 className="font-head" style={{ marginBottom: 12 }}>{tr("➕ كورس جديد")}</h3><LocalizedLink className="btn btn-outline btn-sm" href="/dash/content">{tr("إدارة المحتوى")} ←</LocalizedLink><div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}><input className="input" placeholder={tr("العنوان (عربي)")} value={form.title_ar || ""} onChange={(event) => setForm({ ...form, title_ar: event.target.value })} /><input className="input" placeholder="Title (EN)" value={form.title_en || ""} onChange={(event) => setForm({ ...form, title_en: event.target.value })} /><input className="input" placeholder="标题 (ZH)" value={form.title_zh || ""} onChange={(event) => setForm({ ...form, title_zh: event.target.value })} /><input className="input" placeholder={tr("وصف قصير")} value={form.subtitle_ar || ""} onChange={(event) => setForm({ ...form, subtitle_ar: event.target.value })} /><input className="input" placeholder="Short description (EN)" value={form.subtitle_en || ""} onChange={(event) => setForm({ ...form, subtitle_en: event.target.value })} /><input className="input" placeholder="简短描述 (ZH)" value={form.subtitle_zh || ""} onChange={(event) => setForm({ ...form, subtitle_zh: event.target.value })} /><input className="input" type="number" min={0} step="0.01" placeholder={tr("سعر بالدولار (مثال 99 = 99$)")} value={form.price_usd || ""} onChange={(event) => { setForm({ ...form, price_usd: event.target.value }); setPriceError(""); }} /><select className="select" value={form.relation || "sequential"} onChange={(event) => setForm({ ...form, relation: event.target.value })}><option value="sequential">{tr("متسلسل")}</option><option value="unrelated">{tr("مستقل")}</option></select><label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={!!form.is_free} onChange={(event) => setForm({ ...form, is_free: event.target.checked })} /> {tr("مجاني")}</label><p className="muted" style={{ fontSize: 13, margin: 0 }}>{tr("يُحفظ كمسودة غير منشورة. راجع المحتوى ثم انشره من قائمة الكورسات.")}</p></div><button className="btn btn-primary" style={{ marginTop: 12 }} disabled={busy === "upsertCourse" || !form.title_ar} onClick={async () => { const priceCents = dollarsToCents(form.price_usd); if (Number.isNaN(priceCents)) { setPriceError(tr("أدخل سعراً صالحاً بالدولار")); return; } const payload: Row = { ...form, price_cents: priceCents, is_new: true }; delete payload.price_usd; const result = await run("upsertCourse", payload, "تم إنشاء الكورس ✓"); if (result.ok) { setForm({}); setPriceError(""); } }}>{tr("إنشاء الكورس")}</button>{priceError && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: "8px 0 0" }}>{priceError}</p>}</div>{courses.map((course) => { const courseLevels = levels.filter((level) => level.course_id === course.id).sort((a, b) => a.sort - b.sort); const open = openCourse === course.id; return <div key={course.id} className="card pad"><div className="admin-course-head" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
<button className="btn btn-ghost btn-sm" onClick={() => setOpenCourse(open ? null : course.id)}>{open ? "▾" : "▸"}</button>
<strong className="font-head" title={shown(course)} style={{ fontSize: 17 }}>{shown(course)}</strong>
<span className="admin-course-meta" style={{ display: "contents" }}><span className="chip">{course.slug}</span>{course.is_published ? <span className="chip chip-gold">{tr("منشور")}</span> : <span className="chip chip-lock">{tr("مسودة")}</span>}</span><span style={{ flex: 1 }} /><button className={`btn btn-sm ${course.is_published ? "btn-outline" : "btn-primary"}`} disabled={busy === "setCoursePublished"} onClick={() => { const next = !course.is_published; const prompt = next ? `${tr("نشر")} «${shown(course)}»؟ ${tr("سيتاح للطلاب ظهوره ومحتواه المنشور.")}` : `${tr("إلغاء النشر")} «${shown(course)}»؟ ${tr("سيختفي من الكتالوج العام، وسيبقى محفوظاً ويمكن إعادة نشره.")}`; if (confirm(prompt)) void run("setCoursePublished", { id: course.id, is_published: next }, next ? "تم نشر الكورس ✓" : "تم إلغاء النشر؛ الكورس محفوظ ويمكن استعادته ✓"); }}>{tr(course.is_published ? "إلغاء النشر" : "نشر")}</button></div>{open && <div style={{ marginTop: 16, display: "grid", gap: 14 }}><div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}><input className="input" defaultValue={course.title_ar} placeholder={tr("العنوان (عربي)")} onBlur={(event) => event.target.value !== course.title_ar && run("upsertCourse", { ...course, title_ar: event.target.value }, "تم")} /><input className="input" defaultValue={course.title_en || ""} placeholder="Title (EN)" onBlur={(event) => event.target.value !== (course.title_en || "") && run("upsertCourse", { ...course, title_en: event.target.value }, "تم")} /><input className="input" defaultValue={course.title_zh || ""} placeholder="标题 (ZH)" onBlur={(event) => event.target.value !== (course.title_zh || "") && run("upsertCourse", { ...course, title_zh: event.target.value }, "تم")} /><input className="input" defaultValue={course.subtitle_ar || ""} placeholder={tr("وصف قصير")} onBlur={(event) => event.target.value !== (course.subtitle_ar || "") && run("upsertCourse", { ...course, subtitle_ar: event.target.value }, "تم")} /><input className="input" defaultValue={course.subtitle_en || ""} placeholder="Description (EN)" onBlur={(event) => event.target.value !== (course.subtitle_en || "") && run("upsertCourse", { ...course, subtitle_en: event.target.value }, "تم")} /><input className="input" defaultValue={course.subtitle_zh || ""} placeholder="简短描述 (ZH)" onBlur={(event) => event.target.value !== (course.subtitle_zh || "") && run("upsertCourse", { ...course, subtitle_zh: event.target.value }, "تم")} /><input className="input" type="number" min={0} step="0.01" key={course.price_cents ?? "none"} defaultValue={centsToDollars(course.price_cents)} placeholder={tr("السعر (دولار)")} onBlur={(event) => { const next = event.target.value.trim(); if (next === centsToDollars(course.price_cents)) return; const priceCents = dollarsToCents(next); if (Number.isNaN(priceCents)) { window.alert(tr("أدخل سعراً صالحاً بالدولار")); event.target.value = centsToDollars(course.price_cents); return; } void run("upsertCourse", { ...course, price_cents: priceCents }, "تم"); }} /><input className="input" defaultValue={course.cover_url || ""} placeholder={tr("رابط الغلاف")} onBlur={(event) => event.target.value !== (course.cover_url || "") && run("upsertCourse", { ...course, cover_url: event.target.value }, "تم")} /><label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" defaultChecked={course.is_new} onChange={(event) => run("upsertCourse", { ...course, is_new: event.target.checked }, "تم")} /> {tr("شارة «جديد»")}</label></div><div style={{ display: "grid", gap: 10 }}><div className="font-head" style={{ fontWeight: 700 }}>{tr("المستويات")} ({courseLevels.length})</div>{courseLevels.map((level, index) => <div key={level.id} style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 14 }}><div className="admin-form-row" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
<span className="chip">{index + 1}</span><input className="input" style={{ maxWidth: 220 }} defaultValue={level.title_ar} placeholder={tr("اسم المستوى")} onBlur={(event) => event.target.value !== level.title_ar && run("upsertLevel", { ...level, title_ar: event.target.value }, "تم")} /><input className="input" style={{ maxWidth: 220 }} defaultValue={level.title_en || ""} placeholder="Level title (EN)" onBlur={(event) => event.target.value !== (level.title_en || "") && run("upsertLevel", { ...level, title_en: event.target.value }, "تم")} /><select className="select" style={{ maxWidth: 130 }} defaultValue={level.relation} onChange={(event) => run("upsertLevel", { ...level, relation: event.target.value }, "تم")}><option value="sequential">{tr("يتطلب السابق")}</option><option value="unrelated">{tr("مفتوح")}</option></select><label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5 }}><input type="checkbox" defaultChecked={level.is_free} onChange={(event) => run("upsertLevel", { ...level, is_free: event.target.checked }, "تم")} /> {tr("مجاني")}</label><span style={{ flex: 1 }} /><button className="btn btn-danger btn-sm" onClick={() => confirm(tr("حذف المستوى؟")) && run("deleteLevel", { id: level.id }, "تم الحذف")}>{tr("حذف")}</button></div><div style={{ marginTop: 10, display: "grid", gap: 6 }}>{lessons.filter((lesson) => lesson.level_id === level.id).sort((a, b) => a.sort - b.sort).map((lesson) => { const lessonVideos = videos.filter((video) => video.lesson_id === lesson.id); return <div key={lesson.id} className="admin-lesson-row" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, flexWrap: "wrap", padding: "6px 8px", background: "var(--bg)", borderRadius: 8 }}>
<strong title={shown(lesson)}>{shown(lesson)}</strong>
<span className="admin-lesson-badges" style={{ display: "contents" }}><span className="chip" style={{ fontSize: 10.5 }}>{tr(lesson.subsection)}</span>{lesson.is_free_preview && <span className="chip chip-gold" style={{ fontSize: 10.5 }}>{tr("معاينة")}</span>}{lessonVideos.length ? lessonVideos.map((video) => <span key={video.id} className="chip" style={{ fontSize: 10.5 }}>🎬 {video.lang}{video.bunny_video_id ? " ✓" : ` (${tr("فارغ")})`}</span>) : <span className="chip chip-lock" style={{ fontSize: 10.5 }}>{tr("لا فيديو")}</span>}</span>
<span className="admin-lesson-row-actions" style={{ display: "contents" }}><button type="button" className="btn btn-ghost btn-sm" style={{ padding: "3px 10px" }} aria-expanded={editLesson === lesson.id} onClick={() => setEditLesson(editLesson === lesson.id ? null : lesson.id)}>{editLesson === lesson.id ? "✕" : "✏️"}</button>
<span style={{ flex: 1 }} />
<button className="btn btn-danger btn-sm" style={{ padding: "3px 10px" }} onClick={() => confirm(tr("حذف الدرس؟")) && run("deleteLesson", { id: lesson.id }, "تم")}>{tr("حذف")}</button></span>{editLesson === lesson.id && <LessonEditor lesson={lesson} videos={lessonVideos} run={run} busy={busy} tr={tr} />}</div>; })}</div><AddLesson levelId={level.id} run={run} busy={busy} tr={tr} /></div>)}<AddLevel courseId={course.id} nextSort={courseLevels.length} run={run} busy={busy} tr={tr} /></div></div>}</div>; })}</div>;
}

function AddLevel({ courseId, nextSort, run, busy, tr }: { courseId: string; nextSort: number; run: any; busy: string; tr: (source: any) => string }) {
  const [title, setTitle] = useState(""); const [titleEn, setTitleEn] = useState(""); const [titleZh, setTitleZh] = useState(""); const [descAr, setDescAr] = useState(""); const [descEn, setDescEn] = useState(""); const [descZh, setDescZh] = useState("");
  return <div className="admin-form-row" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input className="input" placeholder={tr("اسم المستوى الجديد (مثال: متقدم +)")} value={title} onChange={(event) => setTitle(event.target.value)} /><input className="input" placeholder="New level title (EN)" value={titleEn} onChange={(event) => setTitleEn(event.target.value)} /><input className="input" placeholder="新阶段名称 (ZH)" value={titleZh} onChange={(event) => setTitleZh(event.target.value)} /><input className="input" placeholder={tr("وصف المستوى")} value={descAr} onChange={(event) => setDescAr(event.target.value)} /><input className="input" placeholder="Level description (EN)" value={descEn} onChange={(event) => setDescEn(event.target.value)} /><input className="input" placeholder="阶段描述 (ZH)" value={descZh} onChange={(event) => setDescZh(event.target.value)} /><button className="btn btn-accent" disabled={!title || busy === "upsertLevel"} onClick={async () => { const result = await run("upsertLevel", { courseId, title_ar: title, title_en: titleEn || null, title_zh: titleZh || null, description_ar: descAr || null, description_en: descEn || null, description_zh: descZh || null, sort: nextSort, relation: "sequential" }, "تمت إضافة المستوى"); if (result.ok) { setTitle(""); setTitleEn(""); setTitleZh(""); setDescAr(""); setDescEn(""); setDescZh(""); } }}>{tr("➕ مستوى")}</button></div>;
}
function AddLesson({ levelId, run, busy, tr }: { levelId: string; run: any; busy: string; tr: (source: any) => string }) {
  const [form, setForm] = useState<Row>({ subsection: "exercises", kind: "video", langs: ["ar"] });
  return <div style={{ marginTop: 12, display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}><input className="input" placeholder={tr("عنوان الدرس")} value={form.title_ar || ""} onChange={(event) => setForm({ ...form, title_ar: event.target.value })} /><input className="input" placeholder="Lesson title (EN)" value={form.title_en || ""} onChange={(event) => setForm({ ...form, title_en: event.target.value })} /><input className="input" placeholder="课时标题 (ZH)" value={form.title_zh || ""} onChange={(event) => setForm({ ...form, title_zh: event.target.value })} /><input className="input" placeholder={tr("نص الدرس")} value={form.body_ar || ""} onChange={(event) => setForm({ ...form, body_ar: event.target.value })} /><input className="input" placeholder="Lesson text (EN)" value={form.body_en || ""} onChange={(event) => setForm({ ...form, body_en: event.target.value })} /><input className="input" placeholder="课时正文 (ZH)" value={form.body_zh || ""} onChange={(event) => setForm({ ...form, body_zh: event.target.value })} /><select className="select" value={form.subsection} onChange={(event) => setForm({ ...form, subsection: event.target.value })}>{Object.keys({ exercises: 1, writing: 1, mistakes: 1, feedback: 1, faq: 1 }).map((key) => <option key={key} value={key}>{tr(key)}</option>)}</select><select className="select" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}><option value="video">{tr("فيديو")}</option><option value="drive">{tr("رابط درايف")}</option><option value="text">{tr("نص")}</option></select><input className="input" placeholder={tr("رابط Drive (اختياري)")} value={form.drive_url || ""} onChange={(event) => setForm({ ...form, drive_url: event.target.value })} /><button className="btn btn-primary btn-sm" disabled={!form.title_ar || busy === "upsertLesson"} onClick={async () => { const result = await run("upsertLesson", { ...form, levelId }, "تمت إضافة الدرس"); if (result.ok) setForm({ subsection: "exercises", kind: "video", langs: ["ar"] }); }}>{tr("➕ درس")}</button></div>;
}
/** Inline editor for an existing lesson: fields, free-preview flag, and video attach by URL or id. */
function LessonEditor({ lesson, videos, run, busy, tr }: { lesson: Row; videos: Row[]; run: (action: string, payload?: Row, success?: string) => Promise<any>; busy: string; tr: (source: any) => string }) {
  const [form, setForm] = useState<Row>({
    title_ar: lesson.title_ar || "",
    title_en: lesson.title_en || "",
    title_zh: lesson.title_zh || "",
    body_ar: lesson.body_ar || "",
    body_en: lesson.body_en || "",
    body_zh: lesson.body_zh || "",
    subsection: lesson.subsection || "exercises",
    kind: lesson.kind || "video",
    drive_url: lesson.drive_url || "",
    is_free_preview: Boolean(lesson.is_free_preview),
  });
  const router = useRouter();
  const [lang, setLang] = useState<VideoLang>("ar");
  const [videoRef, setVideoRef] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [videoError, setVideoError] = useState("");
  const [videoNotice, setVideoNotice] = useState("");
  const attach = async () => {
    const source = parseVideoSource(videoRef);
    if (!source) {
      setVideoError(tr("رابط فيديو غير صالح — الصق رابط Google Drive أو رابط/معرّف Bunny"));
      return;
    }
    setVideoError("");
    const result = await run("attachVideo", { lessonId: lesson.id, videoRef: encodeVideoRef(source), lang }, "تم ربط الفيديو");
    if (result.ok) { setVideoRef(""); setVideoNotice(""); }
  };
  const uploadFile = async () => {
    if (!videoFile) return;
    const exists = videos.some((video) => video.lang === lang);
    if (exists && !window.confirm(tr("يوجد فيديو لهذه اللغة. استبداله؟"))) return;
    setUploading(true);
    setVideoError("");
    setVideoNotice("");
    try {
      const query = new URLSearchParams({ lessonId: lesson.id, lang, ...(exists ? { replace: "true" } : {}) });
      const response = await fetch(`/api/admin/video-upload?${query.toString()}`, {
        method: "POST",
        headers: { "Content-Type": videoFile.type || "video/mp4" },
        body: videoFile,
      });
      const result = await readApiResponse(response, (body) => body.ok === true);
      if (!result.ok) {
        setVideoError(`✗ ${localizeApiError(lang, result.error, "dashboard")}`);
        return;
      }
      setVideoFile(null);
      setVideoNotice(tr("تم رفع الفيديو ✓"));
      router.refresh();
    } catch {
      setVideoError(`✗ ${localizeApiError(lang, undefined, "dashboard")}`);
    } finally {
      setUploading(false);
    }
  };
  return <div style={{ width: "100%", marginTop: 10, display: "grid", gap: 8, padding: 12, border: "1px dashed var(--border)", borderRadius: 10, background: "var(--surface)" }}>
    <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
      <input className="input" placeholder={tr("عنوان الدرس (عربي)")} value={form.title_ar} onChange={(event) => setForm({ ...form, title_ar: event.target.value })} />
      <input className="input" placeholder="Lesson title (EN)" value={form.title_en} onChange={(event) => setForm({ ...form, title_en: event.target.value })} />
      <input className="input" placeholder="课时标题 (ZH)" value={form.title_zh} onChange={(event) => setForm({ ...form, title_zh: event.target.value })} />
      <input className="input" placeholder={tr("نص الدرس")} value={form.body_ar} onChange={(event) => setForm({ ...form, body_ar: event.target.value })} />
      <input className="input" placeholder="Lesson text (EN)" value={form.body_en} onChange={(event) => setForm({ ...form, body_en: event.target.value })} />
      <input className="input" placeholder="课时正文 (ZH)" value={form.body_zh} onChange={(event) => setForm({ ...form, body_zh: event.target.value })} />
      <select className="select" value={form.subsection} onChange={(event) => setForm({ ...form, subsection: event.target.value })}>{["exercises", "writing", "mistakes", "feedback", "faq"].map((key) => <option key={key} value={key}>{tr(key)}</option>)}</select>
      <select className="select" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}><option value="video">{tr("فيديو")}</option><option value="drive">{tr("رابط درايف")}</option><option value="text">{tr("نص")}</option></select>
      <input className="input" placeholder={tr("رابط Drive (اختياري)")} value={form.drive_url} onChange={(event) => setForm({ ...form, drive_url: event.target.value })} />
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={form.is_free_preview} onChange={(event) => setForm({ ...form, is_free_preview: event.target.checked })} /> {tr("معاينة مجانية")}</label>
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <button className="btn btn-primary btn-sm" disabled={busy === "upsertLesson" || !String(form.title_ar).trim()} onClick={() => void run("upsertLesson", { ...form, id: lesson.id, levelId: lesson.level_id, title_en: form.title_en || null, title_zh: form.title_zh || null, drive_url: form.drive_url || null, sort: lesson.sort ?? 0, body_ar: form.body_ar || null, body_en: form.body_en || null, body_zh: form.body_zh || null, langs: lesson.langs || ["ar"] }, "تم حفظ الدرس")}>{tr("حفظ الدرس")}</button>
      <span style={{ flex: 1 }} />
      {videos.map((video) => <span key={video.id} className="chip chip-accent" style={{ fontSize: 11 }}>🎬 {video.lang}: {video.bunny_video_id}</span>)}
    </div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      <select className="select" style={{ maxWidth: 100 }} value={lang} onChange={(event) => setLang(event.target.value as VideoLang)}><option value="ar">{tr("عربي")}</option><option value="en">EN</option><option value="zh">ZH</option></select>
      <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder={tr("رابط Google Drive أو رابط/معرّف Bunny")} value={videoRef} onChange={(event) => { setVideoRef(event.target.value); setVideoError(""); }} />
      <button className="btn btn-outline btn-sm" disabled={!videoRef.trim() || busy === "attachVideo"} onClick={() => void attach()}>🔗 {tr("ربط فيديو")}</button>
    </div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      <label className="btn btn-outline btn-sm" style={{ cursor: uploading ? "not-allowed" : "pointer" }}>
        ⬆️ {videoFile ? videoFile.name : tr("اختيار ملف الفيديو من جهازك")}
        <input type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg" style={{ display: "none" }} disabled={uploading} onChange={(event) => { setVideoFile(event.target.files?.[0] || null); setVideoError(""); setVideoNotice(""); }} />
      </label>
      <button className="btn btn-primary btn-sm" disabled={!videoFile || uploading} onClick={() => void uploadFile()}>⬆️ {uploading ? tr("جارٍ الرفع…") : tr("رفع الملف")}</button>
      <span className="muted" style={{ fontSize: 11.5 }}>{tr("MP4 أو WebM أو MOV — الحد 100MB.")}</span>
    </div>
    {videoNotice && <span role="status" style={{ color: "var(--success, #1b7f4b)", fontSize: 12.5 }}>{videoNotice}</span>}
    {videoError && <span role="alert" style={{ color: "var(--danger, #b3261e)", fontSize: 12.5 }}>{videoError}</span>}
  </div>;
}

function StudentsTab({ data, run, busy }: { data: Row; run: any; busy: string }) {
  const { lang, tr } = useLang(); const profiles = data.profiles as Row[]; const courses = data.courses as Course[]; const levels = data.levels as Level[]; const access = data.access as Row[]; const progress = data.progress as Row[];
  const [newForm, setNewForm] = useState<Row>({}); const [grantUser, setGrantUser] = useState<Row | null>(null); const show = (row?: Course | Level) => row ? localizedField(lang, { ar: row.title_ar, en: row.title_en, zh: row.title_zh }) : "";
  return <div className="grid" style={{ gap: 18 }}><div className="card pad"><h3 className="font-head" style={{ marginBottom: 12 }}>➕ {tr("إضافة مشترك يدوياً")}</h3><div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}><input className="input" placeholder={tr("البريد الإلكتروني")} value={newForm.email || ""} onChange={(event) => setNewForm({ ...newForm, email: event.target.value })} /><input className="input" placeholder={tr("كلمة مرور مؤقتة (6+)")} value={newForm.password || ""} onChange={(event) => setNewForm({ ...newForm, password: event.target.value })} /><input className="input" placeholder={tr("الاسم")} value={newForm.fullName || ""} onChange={(event) => setNewForm({ ...newForm, fullName: event.target.value })} /></div><button className="btn btn-primary" style={{ marginTop: 12 }} disabled={!newForm.email || !newForm.password || busy === "createUser"} onClick={async () => { const result = await run("createUser", newForm, "تم إنشاء الحساب — شاركه بيانات الدخول"); if (result.ok) setNewForm({}); }}>{tr("إنشاء الحساب")}</button></div><div className="card pad" style={{ overflowX: "auto" }}><table className="table"><thead><tr>{["الطالب", "الدور", "الوصولات", "التقدم", "منح / استثناء"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead><tbody>{profiles.map((profile) => { const userAccess = access.filter((item) => item.user_id === profile.id); const completed = progress.filter((item) => item.user_id === profile.id && item.completed).length; return <tr key={profile.id}><td><strong>{profile.full_name || "—"}</strong><div className="muted" style={{ fontSize: 12 }}>{profile.email}</div></td><td><select className="select select-compact" style={{ width: 110, fontSize: 13 }} value={profile.role} onChange={(event) => run("setRole", { userId: profile.id, role: event.target.value }, "تم تغيير الدور")}><option value="student">{tr("طالب")}</option><option value="admin">{tr("أدمن")}</option></select></td><td style={{ fontSize: 13 }}>{userAccess.length === 0 ? <span className="muted">{tr("لا شيء")}</span> : userAccess.map((item) => <span key={item.id} className="chip" style={{ fontSize: 10.5, marginInlineEnd: 4 }}>{item.course_id ? show(courses.find((course) => course.id === item.course_id)) || tr("كورس") : tr("مستوى")} · {tr(item.source)}</span>)}</td><td style={{ fontSize: 13 }}>{completed} {tr("درس مكتمل")}</td><td><button className="btn btn-outline btn-sm" onClick={() => setGrantUser(grantUser?.id === profile.id ? null : profile)}>{tr("منح")}</button></td></tr>; })}</tbody></table>{grantUser && <GrantBox user={grantUser} courses={courses} levels={levels} access={access} run={run} close={() => setGrantUser(null)} tr={tr} show={show} />}</div></div>;
}
function GrantBox({ user, courses, levels, access, run, close, tr, show }: { user: Row; courses: Course[]; levels: Level[]; access: Row[]; run: any; close: () => void; tr: (source: any) => string; show: (row?: Course | Level) => string }) {
  const [courseId, setCourseId] = useState(""); const [levelId, setLevelId] = useState(""); const userAccess = access.filter((item) => item.user_id === user.id);
  return <div className="card pad" style={{ marginTop: 12, background: "var(--primary-soft)" }}><div className="font-head" style={{ fontWeight: 700, marginBottom: 10 }}>{tr("منح وصول لـ")} {user.email}</div><div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><select className="select" style={{ maxWidth: 240 }} value={courseId} onChange={(event) => { setCourseId(event.target.value); setLevelId(""); }}><option value="">{tr("— كورس كامل —")}</option>{courses.map((course) => <option key={course.id} value={course.id}>{show(course)}</option>)}</select>{courseId && <select className="select" style={{ maxWidth: 240 }} value={levelId} onChange={(event) => setLevelId(event.target.value)}><option value="">{tr("كل المستويات")}</option>{levels.filter((level) => level.course_id === courseId).map((level) => <option key={level.id} value={level.id}>{show(level)}</option>)}</select>}<button className="btn btn-primary btn-sm" disabled={!courseId} onClick={async () => { const result = await run("grant", { userId: user.id, courseId: levelId ? null : courseId, levelId: levelId || null, source: "grant" }, "تم المنح ✓"); if (result.ok) close(); }}>{tr("منح")}</button></div>{userAccess.length > 0 && <div style={{ marginTop: 12, display: "grid", gap: 6 }}><div style={{ fontSize: 13, fontWeight: 700 }}>{tr("الوصولات الحالية:")}</div>{userAccess.map((item) => <div key={item.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><span className="chip">{item.course_id ? show(courses.find((course) => course.id === item.course_id)) || tr("كورس") : tr("مستوى")} · {tr(item.source)}</span><button className="btn btn-danger btn-sm" style={{ padding: "2px 10px" }} onClick={() => run("revoke", { userId: user.id, courseId: item.course_id, levelId: item.level_id }, "تم السحب")}>{tr("سحب")}</button></div>)}</div>}</div>;
}



function PaymentsTab({ data, run }: { data: Row; run: any; busy: string }) {
  const { tr } = useLang(); const methods = data.methods as Row[]; const labels: Record<string, string> = { stripe: "بطاقة / Stripe", whatsapp_transfer: "تحويل + إثبات واتساب" };
  return <div className="grid" style={{ gap: 18 }}>{methods.map((method) => <div key={method.id} className="card pad" style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}><strong className="font-head" style={{ fontSize: 17 }}>{tr(labels[method.key] || method.key)}</strong><span className={`chip ${method.enabled ? "chip-gold" : "chip-lock"}`}>{method.enabled ? tr("مفعّلة ✓") : tr("موقوفة")}</span><span style={{ flex: 1 }} /><button className={`btn btn-sm ${method.enabled ? "btn-danger" : "btn-primary"}`} onClick={() => run("togglePaymentMethod", { key: method.key, enabled: !method.enabled }, "تم")}>{method.enabled ? tr("إيقاف") : tr("تفعيل")}</button></div>)}<div className="card pad"><p className="muted" style={{ margin: 0, fontSize: 14 }}>💡 {tr("ملاحظة Stripe: أضف STRIPE_SECRET_KEY في ملف .env. الـ Webhook اختياري — مسار التأكيد يمنح الوصول بعد الدفع. مسار الـ Webhook:")} <code>/api/stripe/webhook</code> {tr("لحدث")} <code>checkout.session.completed</code>. {tr("التحويل اليدوي يظهر تلقائياً في تبويب «طلبات التحويل».")}</p></div></div>;
}

function ContentTab({ data, run }: { data: Row; run: any; busy: string }) {
  const { lang, tr } = useLang(); const testimonials = data.testimonials as Row[]; const top = data.topStudents as Row[]; const works = data.works as Row[]; const faqs = data.faqs as Row[]; const [testimonial, setTestimonial] = useState<Row>({ rating: 5, approved: true }); const [student, setStudent] = useState<Row>({}); const [work, setWork] = useState<Row>({ approved: true }); const [faq, setFaq] = useState<Row>({});
  const text = (record: Row, field: string) => localizedField(lang, { ar: record[`${field}_ar`], en: record[`${field}_en`], zh: record[`${field}_zh`] });
  return <div className="grid" style={{ gap: 18 }}><div className="card pad"><h3 className="font-head" style={{ marginBottom: 12 }}>⭐ {tr("أفضل التعليقات")}</h3><div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))" }}><input className="input" placeholder={tr("اسم الطالب")} value={testimonial.student_name || ""} onChange={(event) => setTestimonial({ ...testimonial, student_name: event.target.value })} /><input className="input" placeholder={tr("نص التعليق (عربي)")} value={testimonial.body_ar || ""} onChange={(event) => setTestimonial({ ...testimonial, body_ar: event.target.value })} /><input className="input" placeholder="Review text (EN)" value={testimonial.body_en || ""} onChange={(event) => setTestimonial({ ...testimonial, body_en: event.target.value })} /><input className="input" type="number" min={1} max={5} placeholder={tr("النجوم")} value={testimonial.rating || 5} onChange={(event) => setTestimonial({ ...testimonial, rating: Number(event.target.value) })} /></div><button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} disabled={!testimonial.student_name || !testimonial.body_ar} onClick={async () => { const result = await run("upsertTestimonial", testimonial, "تمت الإضافة"); if (result.ok) setTestimonial({ rating: 5, approved: true }); }}>{tr("إضافة تعليق")}</button><div style={{ display: "grid", gap: 6, marginTop: 12 }}>{testimonials.map((item) => <div key={item.id} className="admin-row" style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13.5, padding: "6px 10px", background: "var(--bg)", borderRadius: 8 }}><span style={{ color: "var(--gold)" }}>{stars(item.rating)}</span><strong>{item.student_name}</strong><span className="muted admin-row-text" title={text(item, "body")} style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{text(item, "body")}</span><span className={`chip ${item.approved ? "chip-gold" : "chip-lock"}`}>{item.approved ? tr("معروض") : tr("مخفي")}</span><button className="btn btn-outline btn-sm" style={{ padding: "2px 8px" }} onClick={() => run("upsertTestimonial", { ...item, approved: !item.approved }, "تم")}>{item.approved ? tr("إخفاء") : tr("عرض")}</button><button className="btn btn-danger btn-sm" style={{ padding: "2px 8px" }} onClick={() => run("deleteTestimonial", { id: item.id }, "تم الحذف")}>✕</button></div>)}</div></div><div className="card pad"><h3 className="font-head" style={{ marginBottom: 12 }}>🏆 {tr("أفضل الطلاب")}</h3><div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))" }}><input className="input" placeholder={tr("اسم الطالب")} value={student.student_name || ""} onChange={(event) => setStudent({ ...student, student_name: event.target.value })} /><input className="input" placeholder={tr("السبب (عربي)")} value={student.reason_ar || ""} onChange={(event) => setStudent({ ...student, reason_ar: event.target.value })} /><input className="input" placeholder="Reason (EN)" value={student.reason_en || ""} onChange={(event) => setStudent({ ...student, reason_en: event.target.value })} /></div><button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} disabled={!student.student_name} onClick={async () => { const result = await run("upsertTopStudent", { ...student, sort: top.length }, "تمت الإضافة"); if (result.ok) setStudent({}); }}>{tr("إضافة طالب")}</button><div className="admin-top-list" style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>{top.map((item) => <span key={item.id} className="chip" style={{ gap: 8 }}>🏆 {item.student_name}<button style={{ border: "none", background: "none", cursor: "pointer", color: "var(--danger)", fontWeight: 700 }} onClick={() => run("deleteTopStudent", { id: item.id }, "تم الحذف")}>✕</button></span>)}</div></div><div className="card pad"><h3 className="font-head" style={{ marginBottom: 12 }}>🖼️ {tr("أعمال الطلاب")}</h3><div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))" }}><input className="input" placeholder={tr("اسم الطالب")} value={work.student_name || ""} onChange={(event) => setWork({ ...work, student_name: event.target.value })} /><input className="input" placeholder={tr("رابط الصورة")} value={work.image_url || ""} onChange={(event) => setWork({ ...work, image_url: event.target.value })} /><input className="input" placeholder={tr("التعليق (عربي)")} value={work.caption_ar || ""} onChange={(event) => setWork({ ...work, caption_ar: event.target.value })} /><input className="input" placeholder="Caption (EN)" value={work.caption_en || ""} onChange={(event) => setWork({ ...work, caption_en: event.target.value })} /></div><button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} disabled={!work.image_url || !work.student_name} onClick={async () => { const result = await run("upsertWork", work, "تمت الإضافة"); if (result.ok) setWork({ approved: true }); }}>{tr("إضافة عمل")}</button><div className="admin-works" style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>{works.map((item) => <div key={item.id} className="admin-work" style={{ width: 130, textAlign: "center" }}><img src={item.image_url} alt="" style={{ width: 130, height: 130, objectFit: "cover", borderRadius: 10, border: "1px solid var(--border)" }} /><div style={{ fontSize: 12, marginTop: 4 }}>{item.student_name}</div><button className="btn btn-danger btn-sm" style={{ padding: "1px 8px", fontSize: 11 }} onClick={() => run("deleteWork", { id: item.id }, "تم الحذف")}>{tr("حذف")}</button></div>)}</div></div><div className="card pad"><h3 className="font-head" style={{ marginBottom: 12 }}>❓ {tr("الأسئلة الشائعة")}</h3><div style={{ display: "grid", gap: 8 }}><input className="input" placeholder={tr("السؤال (عربي)")} value={faq.question_ar || ""} onChange={(event) => setFaq({ ...faq, question_ar: event.target.value })} /><input className="input" placeholder="Question (EN)" value={faq.question_en || ""} onChange={(event) => setFaq({ ...faq, question_en: event.target.value })} /><textarea className="textarea" rows={2} placeholder={tr("الجواب (عربي)")} value={faq.answer_ar || ""} onChange={(event) => setFaq({ ...faq, answer_ar: event.target.value })} /><textarea className="textarea" rows={2} placeholder="Answer (EN)" value={faq.answer_en || ""} onChange={(event) => setFaq({ ...faq, answer_en: event.target.value })} /><button className="btn btn-primary btn-sm" disabled={!faq.question_ar || !faq.answer_ar} onClick={async () => { const result = await run("upsertFaq", { ...faq, sort: faqs.length }, "تمت الإضافة"); if (result.ok) setFaq({}); }}>{tr("إضافة سؤال")}</button></div><div style={{ display: "grid", gap: 6, marginTop: 12 }}>{faqs.map((item) => <div key={item.id} className="admin-faq-row" style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13.5, padding: "6px 10px", background: "var(--bg)", borderRadius: 8 }}><strong style={{ flex: 1 }} title={text(item, "question")}>{text(item, "question")}</strong><button className="btn btn-danger btn-sm" style={{ padding: "2px 8px" }} onClick={() => run("deleteFaq", { id: item.id }, "تم الحذف")}>{tr("حذف")}</button></div>)}</div></div></div>;
}


function AuditTab({ data, tr }: { data: Row; tr: (source: any) => string }) {
  const entries = data.auditLogs as Row[];
  const labels: Record<string, string> = Object.fromEntries(Object.entries(ACTION_COPY).map(([key, source]) => [key, tr(source)]));
  if (!data.auditLogsReady) return <div className="card pad"><strong>{tr("سجل التغييرات غير مهيأ في قاعدة البيانات.")}</strong><p className="muted">{tr("شغّل ترحيل قاعدة البيانات")} <code>supabase/migrations/20261001000000_admin_audit.sql</code> {tr("ثم أعد تحميل اللوحة.")}</p></div>;
  return <div className="card pad" style={{ overflowX: "auto" }}><h2 className="font-head" style={{ marginBottom: 6 }}>{tr("سجل تغييرات الإدارة")}</h2><p className="muted" style={{ marginTop: 0 }}>{tr("آخر 100 تغيير ناجح. الحقول الحساسة مستبعدة من اللقطات.")}</p>{!entries.length ? <p className="muted">{tr("لا توجد تغييرات مسجلة بعد.")}</p> : <table className="table"><thead><tr>{["الوقت", "المنفّذ", "الإجراء", "الكيان", "قبل", "بعد"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td dir="ltr" style={{ whiteSpace: "nowrap" }}>{fmtDate(entry.created_at)}</td><td>{entry.actor_email}</td><td>{labels[entry.action] || entry.action}</td><td>{entry.entity_type}{entry.entity_id ? ` · ${entry.entity_id}` : ""}</td><td><AuditSnapshot value={entry.before_data} tr={tr} /></td><td><AuditSnapshot value={entry.after_data} tr={tr} /></td></tr>)}</tbody></table>}</div>;
}
function AuditSnapshot({ value, tr }: { value: unknown; tr: (source: any) => string }) { if (value == null) return <span className="muted">—</span>; return <details><summary>{tr("عرض")}</summary><pre style={{ maxWidth: 300, maxHeight: 220, overflow: "auto", whiteSpace: "pre-wrap", fontSize: 11 }}>{JSON.stringify(value)}</pre></details>; }
function DonationsTab({ data, stats }: { data: Row; stats: { donationsTotal: number } }) { const { tr } = useLang(); const donations = data.donations as Row[]; return <div className="card pad" style={{ overflowX: "auto" }}><h3 className="font-head" style={{ marginBottom: 8 }}>🎁 {tr("التبرعات")}</h3><p style={{ fontSize: 15 }}>{tr("الإجمالي:")} <strong>{money(stats.donationsTotal)}</strong> {tr("من")} {donations.length} {tr("تبرعات")}</p><table className="table"><thead><tr>{["المتبرع", "المبلغ", "المصدر", "التاريخ"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead><tbody>{donations.map((item) => <tr key={item.id}><td>{item.name || item.email || "—"}</td><td><strong>{money(item.amount_cents)}</strong></td><td><span className="chip">{item.source === "stripe" ? "Stripe" : tr("يدوي")}</span></td><td className="muted" style={{ fontSize: 12.5 }}>{fmtDate(item.created_at)}</td></tr>)}</tbody></table>{donations.length === 0 && <p className="muted">{tr("لا توجد تبرعات بعد.")}</p>}</div>; }

function ContentManagerLink() {
  const { tr } = useLang();
  return <div className="card pad" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
    <div style={{ flex: 1 }}>
      <h3 className="font-head" style={{ margin: 0 }}>{tr("إدارة المحتوى")}</h3>
      <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>{tr("شجرة الكورسات والمستويات والدروس، ورفع فيديو لكل لغة، وإضافة المحتوى القادم.")}</p>
    </div>
    <LocalizedLink className="btn btn-primary" href="/dash/content">{tr("فتح إدارة المحتوى")} ←</LocalizedLink>
  </div>;
}
