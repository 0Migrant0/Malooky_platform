"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { useLang } from "@/components/LangProvider";
import { localizedField } from "@/lib/i18n";
import { money } from "@/lib/ui";

type Row = Record<string, any>;

export default function DashboardPackages({ data, run, busy }: {
  data: Row;
  run: (action: string, payload?: Row, success?: string) => Promise<any>;
  busy: string;
}) {
  const { lang, tr } = useLang();
  const packages = data.packages as Row[];
  const courses = data.courses as Row[];
  const [form, setForm] = useState<Row>({ all_courses: true, is_active: true });
  const title = (record: Row) => localizedField(lang, { ar: record.title_ar, en: record.title_en });

  return (
    <div className="grid" style={{ gap: 18 }}>
      <div className="card pad">
        <h3 className="font-head" style={{ marginBottom: 12 }}>➕ {tr("باقة جديدة")}</h3>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <input className="input" placeholder={tr("اسم الباقة (عربي)")} value={form.title_ar || ""} onChange={(event) => setForm({ ...form, title_ar: event.target.value })} />
          <input className="input" placeholder="Package name (EN)" value={form.title_en || ""} onChange={(event) => setForm({ ...form, title_en: event.target.value })} />
          <input className="input" placeholder={tr("السعر بالسنت (29900 = 299$)")} value={form.price_cents || ""} onChange={(event) => setForm({ ...form, price_cents: event.target.value })} />
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={!!form.all_courses} onChange={(event) => setForm({ ...form, all_courses: event.target.checked })} /> {tr("كل الكورسات")}</label>
        </div>
        {!form.all_courses && <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>{courses.map((course) => <label key={course.id} style={{ fontSize: 13.5, display: "flex", gap: 6, alignItems: "center", border: "1px solid var(--border)", borderRadius: 999, padding: "4px 12px" }}><input type="checkbox" checked={(form.course_ids || []).includes(course.id)} onChange={(event) => { const ids: string[] = form.course_ids || []; setForm({ ...form, course_ids: event.target.checked ? [...ids, course.id] : ids.filter((id) => id !== course.id) }); }} />{title(course)}</label>)}</div>}
        <button className="btn btn-primary" style={{ marginTop: 12 }} disabled={!form.title_ar || !form.price_cents || busy === "upsertPackage"} onClick={async () => { const result = await run("upsertPackage", form, "تم إنشاء الباقة"); if (result.ok) setForm({ all_courses: true, is_active: true }); }}>{tr("إنشاء الباقة")}</button>
      </div>

      <div className="card pad" style={{ overflowX: "auto" }}>
        <h3 className="font-head" style={{ marginBottom: 12 }}>{tr("الباقات")}</h3>
        <table className="table">
          <thead><tr>{["الاسم", "السعر", "النطاق", "الحالة", "إجراء"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead>
          <tbody>
            {packages.map((pack) => (
              <tr key={pack.id}>
                <td><strong>{title(pack)}</strong></td>
                <td>{money(pack.price_cents)}</td>
                <td className="muted" style={{ fontSize: 13 }}>{pack.all_courses ? tr("كل الكورسات") : `${(pack.course_ids || []).length} ${tr("كورسات")}`}</td>
                <td><span className={`chip ${pack.is_active ? "chip-gold" : "chip-lock"}`}>{pack.is_active ? tr("مفعّلة ✓") : tr("موقوفة")}</span></td>
                <td><div style={{ display: "flex", gap: 6 }}>
                  <button className="btn btn-outline btn-sm" disabled={busy === "upsertPackage"} onClick={() => run("upsertPackage", { ...pack, is_active: !pack.is_active }, "تم التحديث")}>{pack.is_active ? tr("إيقاف") : tr("تفعيل")}</button>
                  <button className="btn btn-danger btn-sm" disabled={busy === "deletePackage"} onClick={() => { if (window.confirm(tr("حذف الباقة؟"))) void run("deletePackage", { id: pack.id }, "تم الحذف"); }}>{tr("حذف")}</button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {packages.length === 0 && <p className="muted">{tr("لا توجد باقات.")}</p>}
      </div>
    </div>
  );
}
