"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { useLang } from "@/components/LangProvider";
import { couponState } from "@/lib/coupons";
import { fmtDate, money } from "@/lib/ui";
import type { Coupon } from "@/lib/types";

type Row = Record<string, any>;

export default function DashboardCoupons({ data, run, busy }: {
  data: Row;
  run: (action: string, payload?: Row, success?: string) => Promise<any>;
  busy: string;
}) {
  const { tr } = useLang();
  const coupons = data.coupons as Coupon[];
  const [form, setForm] = useState<Row>({ discount_type: "percent", percent_off: 10, status: "active" });

  const editing = form.code && coupons.some((coupon) => coupon.code === form.code);
  const reset = () => setForm({ discount_type: "percent", percent_off: 10, status: "active" });
  const statusLabel = (status: string) => status === "active" ? tr("مفعّلة ✓") : status === "paused" ? tr("موقوفة") : tr("متوقفة");

  async function save() {
    const payload = {
      ...form,
      code: String(form.code || "").toUpperCase().trim(),
      percent_off: form.discount_type === "percent" ? Number(form.percent_off || 0) : null,
      amount_off_cents: form.discount_type === "amount" ? Math.round(Number(form.amount_off_cents || 0)) : null,
      max_uses: form.max_uses === "" || form.max_uses == null ? null : Number(form.max_uses),
      starts_at: form.starts_at || null,
      expires_at: form.expires_at || null,
    };
    const result = await run("upsertCoupon", payload, "تم حفظ الكوبون");
    if (result.ok) reset();
  }

  return (
    <div className="grid" style={{ gap: 18 }}>
      <div className="card pad">
        <h3 className="font-head" style={{ marginBottom: 12 }}>➕ {tr("كود خصم")}</h3>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
          <input className="input" dir="ltr" placeholder="CODE" value={form.code || ""} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} />
          <select className="select" value={form.discount_type} onChange={(event) => setForm({ ...form, discount_type: event.target.value })}>
            <option value="percent">{tr("نسبة")}</option>
            <option value="amount">{tr("مبلغ ثابت")}</option>
          </select>
          {form.discount_type === "percent"
            ? <input className="input" type="number" min={1} max={100} placeholder="%" value={form.percent_off ?? ""} onChange={(event) => setForm({ ...form, percent_off: event.target.value })} />
            : <input className="input" type="number" min={1} placeholder={tr("بالسنت")} value={form.amount_off_cents ?? ""} onChange={(event) => setForm({ ...form, amount_off_cents: event.target.value })} />}
          <input className="input" type="number" min={1} placeholder={tr("حد الاستخدام")} value={form.max_uses ?? ""} onChange={(event) => setForm({ ...form, max_uses: event.target.value })} />
          <label style={{ display: "grid", gap: 4, fontSize: 12.5 }} className="muted">{tr("يبدأ في")}
            <input className="input" type="datetime-local" value={form.starts_at || ""} onChange={(event) => setForm({ ...form, starts_at: event.target.value })} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12.5 }} className="muted">{tr("ينتهي في")}
            <input className="input" type="datetime-local" value={form.expires_at || ""} onChange={(event) => setForm({ ...form, expires_at: event.target.value })} />
          </label>
          <select className="select" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
            <option value="active">{tr("مفعّلة")}</option>
            <option value="paused">{tr("إيقاف مؤقت")}</option>
            <option value="stopped">{tr("إيقاف نهائي")}</option>
          </select>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className="btn btn-primary" disabled={!String(form.code || "").trim() || busy === "upsertCoupon"} onClick={save}>{editing ? tr("حفظ التعديل") : tr("إضافة كوبون")}</button>
          {editing && <button className="btn btn-outline" onClick={reset}>{tr("إلغاء")}</button>}
        </div>
      </div>

      <div className="card pad" style={{ overflowX: "auto" }}>
        <h3 className="font-head" style={{ marginBottom: 12 }}>{tr("كوبونات الخصم")}</h3>
        <table className="table">
          <thead><tr>{["CODE", "النوع", "الخصم", "عدد الاستخدامات", "يبدأ في", "ينتهي في", "الحالة", "إجراء"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead>
          <tbody>
            {coupons.map((coupon) => {
              const state = couponState(coupon);
              return (
                <tr key={coupon.code}>
                  <td dir="ltr"><strong>{coupon.code}</strong></td>
                  <td style={{ fontSize: 13 }}>{coupon.discount_type === "amount" ? tr("مبلغ ثابت") : tr("نسبة")}</td>
                  <td>{coupon.discount_type === "amount" ? money(coupon.amount_off_cents) : `${coupon.percent_off}%`}</td>
                  <td className="muted" style={{ fontSize: 13 }}>{coupon.used_count}{coupon.max_uses ? ` / ${coupon.max_uses}` : ""}</td>
                  <td className="muted" style={{ fontSize: 12.5 }}>{coupon.starts_at ? fmtDate(coupon.starts_at) : "—"}</td>
                  <td className="muted" style={{ fontSize: 12.5 }}>{coupon.expires_at ? fmtDate(coupon.expires_at) : "—"}</td>
                  <td><span className={`chip ${coupon.status === "active" ? "chip-gold" : "chip-lock"}`} title={state}>{statusLabel(coupon.status)}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button className="btn btn-outline btn-sm" onClick={() => setForm({
                        code: coupon.code,
                        discount_type: coupon.discount_type,
                        percent_off: coupon.percent_off ?? "",
                        amount_off_cents: coupon.amount_off_cents ?? "",
                        max_uses: coupon.max_uses ?? "",
                        starts_at: coupon.starts_at ? coupon.starts_at.slice(0, 16) : "",
                        expires_at: coupon.expires_at ? coupon.expires_at.slice(0, 16) : "",
                        status: coupon.status,
                      })}>{tr("تعديل")}</button>
                      {coupon.status !== "active" && <button className="btn btn-primary btn-sm" disabled={busy === "setCouponStatus"} onClick={() => run("setCouponStatus", { code: coupon.code, status: "active" }, "تم التفعيل")}>{tr("استئناف")}</button>}
                      {coupon.status === "active" && <button className="btn btn-outline btn-sm" disabled={busy === "setCouponStatus"} onClick={() => run("setCouponStatus", { code: coupon.code, status: "paused" }, "تم الإيقاف المؤقت")}>{tr("إيقاف مؤقت")}</button>}
                      {coupon.status !== "stopped" && <button className="btn btn-danger btn-sm" disabled={busy === "setCouponStatus"} onClick={() => run("setCouponStatus", { code: coupon.code, status: "stopped" }, "تم الإيقاف")}>{tr("إيقاف نهائي")}</button>}
                      <button className="btn btn-danger btn-sm" disabled={busy === "deleteCoupon"} onClick={() => { if (window.confirm(tr("حذف الكوبون؟"))) void run("deleteCoupon", { code: coupon.code }, "تم الحذف"); }}>{tr("حذف")}</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {coupons.length === 0 && <p className="muted">{tr("لا توجد كوبونات.")}</p>}
      </div>
    </div>
  );
}
