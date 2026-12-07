"use client";

import Link from "next/link";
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
      return course ? localizedField(lang, { ar: course.title_ar, en: course.title_en }) : tr("كورس");
    }
    if (order.package_id) {
      const pack = packages.find((item) => item.id === order.package_id);
      return pack ? localizedField(lang, { ar: pack.title_ar, en: pack.title_en }) : tr("باقة");
    }
    const level = levels.find((item) => item.id === order.level_id);
    return level ? localizedField(lang, { ar: level.title_ar, en: level.title_en }) : tr("مستوى");
  };
  const orderStatus = (status: string) => status === "approved" ? tr("مقبول") : status === "rejected" ? tr("مرفوض") : tr("معلّق");
  const bookingStatus = (status: string) => status === "confirmed" ? tr("مؤكد") : status === "cancelled" ? tr("ملغى") : status === "completed" ? tr("مكتمل") : tr("معلّق");

  return (
    <div className="container" style={{ padding: "50px 20px" }}>
      <h1 className="section-title">{tr("كورساتي")}</h1>
      <p className="section-sub">{tr("تابع تقدمك وكمّل من حيث توقفت.")}</p>
      {courses.length === 0 ? <div className="card pad" style={{ marginTop: 24, textAlign: "center" }}><div style={{ fontSize: 36 }}>🎨</div><p style={{ fontWeight: 600, marginTop: 8 }}>{tr("لم تُسجّل في أي كورس بعد")}</p><Link className="btn btn-primary" style={{ marginTop: 14 }} href="/courses">{tr("تصفح الكورسات")}</Link></div> : (
        <div className="grid grid-3" style={{ marginTop: 26 }}>
          {courses.map((course) => {
            const courseLevels = levels.filter((level) => level.course_id === course.id);
            const percent = courseProgress(courseLevels, lessons, progress);
            const owned = hasCourseRow(course.id, access);
            const nextLevel = courseLevels.find((level, index) => levelUnlocked(courseLevels, index, access, progress, lessons) && levelProgress(level, lessons, progress) < 100);
            const title = localizedField(lang, { ar: course.title_ar, en: course.title_en });
            const completeCount = courseLevels.filter((level) => levelProgress(level, lessons, progress) >= 100).length;
            return <div key={course.id} className="card" style={{ overflow: "hidden" }}><div style={{ position: "relative", aspectRatio: "16/8", background: "var(--primary-soft)" }}>{course.cover_url ? <img src={course.cover_url} alt={title} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div className="font-head" style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 54, color: "var(--primary)", opacity: 0.3 }}>م</div>}</div><div style={{ padding: 18 }}><div style={{ display: "flex", alignItems: "center", gap: 12 }}><ProgressRing value={percent} /><div><div className="font-head" style={{ fontWeight: 700, fontSize: 17 }}>{title}</div><div className="muted" style={{ fontSize: 13 }}>{completeCount}/{courseLevels.length} {tr("مستويات مكتملة")}</div></div></div><div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}><Link className="btn btn-primary btn-sm" href={`/learn/${course.slug}${nextLevel ? `?level=${nextLevel.id}` : ""}`}>{tr(percent === 0 ? "ابدأ الكورس" : "متابعة التعلم")} ←</Link>{!owned && <span className="chip chip-lock">{tr("وصول جزئي")}</span>}</div></div></div>;
          })}
        </div>
      )}

      <section style={{ marginTop: 46 }}>
        <h2 className="section-title" style={{ fontSize: 24 }}>{tr("طلبات الدفع")}</h2>
        {orders.length === 0 ? <p className="muted">{tr("لا توجد طلبات دفع.")}</p> : (
          <div className="card pad" style={{ overflowX: "auto", marginTop: 14 }}>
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

      <section style={{ marginTop: 36 }}>
        <h2 className="section-title" style={{ fontSize: 24 }}>{tr("حجوزات الاستشارات")}</h2>
        {bookings.length === 0 ? <p className="muted">{tr("لا توجد استشارات بعد.")}</p> : (
          <div className="card pad" style={{ overflowX: "auto", marginTop: 14 }}>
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
