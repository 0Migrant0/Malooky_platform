"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { useLang } from "@/components/LangProvider";
import { localizedField } from "@/lib/i18n";
import { fmtDate, money } from "@/lib/ui";

type Row = Record<string, any>;

export default function DashboardOrders({ data, run, busy }: {
  data: Row;
  run: (action: string, payload?: Row, success?: string) => Promise<any>;
  busy: string;
}) {
  const { lang, tr } = useLang();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const orders = (data.orders as Row[]).filter((order) => filter === "all" || order.status === "pending");
  const profiles = data.profiles as Row[];
  const levels = data.levels as Row[];
  const packages = data.packages as Row[];
  const courses = data.courses as Row[];

  const productName = (order: Row) => {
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
  const studentName = (order: Row) => {
    if (order.full_name) return order.full_name;
    const profile = profiles.find((item) => item.id === order.user_id);
    return profile?.full_name || order.email;
  };
  const whatsappHref = (order: Row) => `https://wa.me/${String(order.whatsapp || "").replace(/[^0-9]/g, "")}`;

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card pad">
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <h3 className="font-head" style={{ margin: 0 }}>{tr("طلبات الدفع اليدوي")}</h3>
          <span style={{ flex: 1 }} />
          <button className={`btn btn-sm ${filter === "pending" ? "btn-primary" : "btn-outline"}`} onClick={() => setFilter("pending")}>{tr("المعلّقة")}</button>
          <button className={`btn btn-sm ${filter === "all" ? "btn-primary" : "btn-outline"}`} onClick={() => setFilter("all")}>{tr("الكل")}</button>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>{["الطالب", "واتساب", "المنتج", "السعر", "الخصم", "الإجمالي", "الإثبات", "الحالة", "التاريخ", "إجراء"].map((item) => <th key={item}>{tr(item)}</th>)}</tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong>{studentName(order)}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>{order.email}</div>
                  </td>
                  <td dir="ltr" style={{ fontSize: 13 }}>
                    <a href={whatsappHref(order)} target="_blank" rel="noreferrer">{order.whatsapp}</a>
                  </td>
                  <td style={{ fontSize: 13 }}>{productName(order)}</td>
                  <td className="muted" style={{ fontSize: 13 }}>{money(order.list_amount ?? order.amount)}</td>
                  <td className="muted" style={{ fontSize: 13 }}>
                    {order.discount_cents ? <>{money(order.discount_cents)}{order.coupon_code ? <div className="chip" style={{ fontSize: 10.5 }}>{order.coupon_code}</div> : null}</> : tr("لا يوجد")}
                  </td>
                  <td><strong>{money(order.amount)}</strong></td>
                  <td>{order.proof_signed_url ? <a className="chip" href={order.proof_signed_url} target="_blank" rel="noreferrer">{tr("عرض الإثبات")}</a> : <span className="muted">—</span>}</td>
                  <td><span className={`chip ${order.status === "pending" ? "chip-accent" : order.status === "approved" ? "chip-gold" : "chip-lock"}`}>{tr(order.status === "pending" ? "معلّق" : order.status === "approved" ? "مقبول" : "مرفوض")}</span></td>
                  <td className="muted" style={{ fontSize: 12.5 }}>{fmtDate(order.created_at)}</td>
                  <td>
                    {order.status === "pending" ? (
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-primary btn-sm" disabled={busy === "approveOrder"} onClick={() => run("approveOrder", { id: order.id }, "تم القبول والتفعيل ✓")}>{tr("تأكيد الاستلام")}</button>
                        <button className="btn btn-danger btn-sm" disabled={busy === "rejectOrder"} onClick={() => {
                          const note = window.prompt(tr("سبب الرفض (اختياري)")) ?? "";
                          void run("rejectOrder", { id: order.id, note }, "تم الرفض");
                        }}>{tr("رفض")}</button>
                      </div>
                    ) : <span className="muted" style={{ fontSize: 12 }}>{order.reviewed_at ? fmtDate(order.reviewed_at) : "—"}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {orders.length === 0 && <p className="muted">{tr("لا توجد طلبات.")}</p>}
      </div>
    </div>
  );
}
