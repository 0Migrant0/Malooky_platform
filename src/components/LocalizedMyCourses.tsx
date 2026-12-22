"use client";

import Link from "@/components/LocalizedLink";
import { useLang } from "@/components/LangProvider";
import { localizedField } from "@/lib/i18n";
import { courseProgress, levelProgress, levelUnlocked, hasCourseRow } from "@/lib/access";
import { fmtDate, money } from "@/lib/ui";
import { formatSlotDateTime } from "@/lib/consultations";
import type { Access, ConsultationBooking, ConsultationSlot, ConsultationType, Course, Lesson, Level, ManualOrder, Package, Progress } from "@/lib/types";
import ProgressRing from "@/components/ProgressRing";

export default function LocalizedMyCourses({ courses, levels, lessons, access, progress, orders, bookings, slots, types, packages }: {
  courses: Course[];
  levels: Level[];
  lessons: Lesson[];
  access: Access[];
  progress: Progress[];
  orders: ManualOrder[];
  bookings: ConsultationBooking[];
  slots: ConsultationSlot[];
  types: ConsultationType[];
  packages: Package[];
}) {
  const { lang, tr } = useLang();
  const productName = (order: ManualOrder) => {
    if (order.course_id) {
      const course = courses.find((item) => item.id === order.course_id);
      return course ? localizedField(lang, { ar: course.title_ar, en: course.title_en, zh: course.title_zh }) : tr("كورس");
    }
    if (order.package_id) {
      const pack = packages.find((item) => item.id === order.package_id);
      return pack ? localizedField(lang, { ar: pack.title_ar, en: pack.title_en }) : tr("باقة");
    }
    const level = levels.find((item) => item.id === order.level_id);
    return level ? localizedField(lang, { ar: level.title_ar, en: level.title_en, zh: level.title_zh }) : tr("مستوى");
  };
  const orderStatus = (status: string) => status === "approved" ? tr("مقبول") : status === "rejected" ? tr("مرفوض") : tr("معلّق");
  const bookingStatus = (status: string) => status === "confirmed" ? tr("مؤكد") : status === "cancelled" ? tr("ملغى") : status === "completed" ? tr("مكتمل") : tr("معلّق");

  return (
    <div className="container section" style={{ paddingBottom: 0 }}>
      <div className="chapter-head" style={{ marginBottom: "clamp(28px, 3.4vw, 48px)" }}>
        <span className="eyebrow">{tr("كورساتي")}</span>
        <h1 className="section-title">{tr("كورساتي")}</h1>
        <p className="section-sub">{tr("تابع تقدمك وكمّل من حيث توقفت.")}</p>
      </div>

      {courses.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-mark" aria-hidden="true">م</span>
          <p style={{ fontWeight: 500, fontSize: 18, margin: 0 }}>{tr("لم تُسجّل في أي كورس بعد")}</p>
          <Link className="btn btn-primary" href="/courses">{tr("تصفح الكورسات")}</Link>
        </div>
      ) : (
        <div className="grid grid-3">
          {courses.map((course) => {
            const courseLevels = levels.filter((level) => level.course_id === course.id);
            const percent = courseProgress(courseLevels, lessons, progress);
            const owned = hasCourseRow(course.id, access);
            const nextLevel = courseLevels.find((level, index) => levelUnlocked(courseLevels, index, access, progress, lessons) && levelProgress(level, lessons, progress) < 100);
            const title = localizedField(lang, { ar: course.title_ar, en: course.title_en, zh: course.title_zh });
            const completeCount = courseLevels.filter((level) => levelProgress(level, lessons, progress) >= 100).length;
            return (
              <article key={course.id} className="course-card">
                <div className="course-cover">
                  {course.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={course.cover_url} alt={title} loading="lazy" />
                  ) : (
                    <div className="placeholder-art" style={{ width: "100%", height: "100%" }} aria-hidden="true">
                      <span style={{ fontSize: 64 }}>م</span>
                    </div>
                  )}
                </div>
                <div className="course-card-body">
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <ProgressRing value={percent} />
                    <div>
                      <div className="course-card-title" style={{ fontSize: 20 }}>{title}</div>
                      <div className="muted" style={{ fontSize: 13 }}>{completeCount}/{courseLevels.length} {tr("مستويات مكتملة")}</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap", alignItems: "center" }}>
                    <Link className="btn btn-primary btn-sm" href={`/learn/${course.slug}${nextLevel ? `?level=${nextLevel.id}` : ""}`}>
                      {tr(percent === 0 ? "ابدأ الكورس" : "متابعة التعلم")} ←
                    </Link>
                    {!owned && <span className="chip chip-lock">{tr("وصول جزئي")}</span>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section className="section" style={{ paddingBottom: 0 }}>
        <div className="chapter-head">
          <span className="eyebrow">{tr("الحساب")}</span>
          <h2 className="section-title" style={{ fontSize: "clamp(24px, 2.6vw, 34px)" }}>{tr("طلبات الدفع")}</h2>
        </div>
        {orders.length === 0 ? <p className="muted">{tr("لا توجد طلبات دفع.")}</p> : (
          <div className="card pad" style={{ overflowX: "auto" }}>
            <table className="table">
              <thead><tr>{["المنتج", "السعر", "الخصم", "الإجمالي", "الحالة", "التاريخ"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>{productName(order)}</td>
                    <td className="muted">{money(order.list_amount ?? order.amount)}</td>
                    <td className="muted">{order.discount_cents ? `${money(order.discount_cents)}${order.coupon_code ? ` (${order.coupon_code})` : ""}` : tr("لا يوجد")}</td>
                    <td><strong>{money(order.amount)}</strong></td>
                    <td><span className={`chip ${order.status === "approved" ? "chip-gold" : order.status === "pending" ? "chip-accent" : "chip-lock"}`}>{orderStatus(order.status)}</span></td>
                    <td className="muted" style={{ fontSize: 12.5 }}>{fmtDate(order.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section-tight">
        <div className="chapter-head">
          <span className="eyebrow">{tr("الحساب")}</span>
          <h2 className="section-title" style={{ fontSize: "clamp(24px, 2.6vw, 34px)" }}>{tr("حجوزات الاستشارات")}</h2>
        </div>
        {bookings.length === 0 ? <p className="muted">{tr("لا توجد استشارات بعد.")}</p> : (
          <div className="card pad" style={{ overflowX: "auto" }}>
            <table className="table">
              <thead><tr>{["الاستشارة", "الموعد", "الإجمالي", "الحالة"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead>
              <tbody>
                {bookings.map((booking) => {
                  const type = types.find((item) => item.id === booking.type_id);
                  const slot = slots.find((item) => item.id === booking.slot_id);
                  return (
                    <tr key={booking.id}>
                      <td>{type ? localizedField(lang, { ar: type.title_ar, en: type.title_en }) : tr("استشارة")}</td>
                      <td className="muted" style={{ fontSize: 13 }}>{slot ? formatSlotDateTime(slot.starts_at, lang) : "—"}</td>
                      <td><strong>{money(booking.amount_cents)}</strong></td>
                      <td><span className={`chip ${booking.status === "confirmed" || booking.status === "completed" ? "chip-gold" : booking.status === "cancelled" ? "chip-lock" : "chip-accent"}`}>{bookingStatus(booking.status)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
