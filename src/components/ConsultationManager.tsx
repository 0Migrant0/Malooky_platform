"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import LocalizedLink from "@/components/LocalizedLink";
import { localizedField, localizeApiError } from "@/lib/i18n";
import { readApiResponse } from "@/lib/client-api";
import { durationLabel, formatSlotDateTime } from "@/lib/consultations";
import { money } from "@/lib/ui";

type Row = Record<string, any>;

export default function ConsultationManager({ data }: { data: Row }) {
  const { lang, tr } = useLang();
  const router = useRouter();
  const types = data.types as Row[];
  const slots = data.slots as Row[];
  const bookings = data.bookings as Row[];
  const requests = data.requests as Row[];
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const [typeForm, setTypeForm] = useState<Row>({ duration_minutes: 30, price_cents: 5000, is_active: true });
  const [slotType, setSlotType] = useState(types[0]?.id || "");
  const [slotDate, setSlotDate] = useState("");
  const [slotTimes, setSlotTimes] = useState("");
  const [slotError, setSlotError] = useState("");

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

  function typeName(id: string | null) {
    const type = types.find((item) => item.id === id);
    return type ? localizedField(lang, { ar: type.title_ar, en: type.title_en }) : tr("استشارة");
  }
  function slotLabel(id: string) {
    const slot = slots.find((item) => item.id === id);
    return slot ? formatSlotDateTime(slot.starts_at, lang) : "—";
  }

  async function createSlots() {
    const times = slotTimes.split(",").map((value) => value.trim()).filter(Boolean);
    if (!slotType || !slotDate || !times.length) { setSlotError(tr("اختر النوع والتاريخ والوقت")); return; }
    const startsAt = times.map((time) => {
      const date = new Date(`${slotDate}T${time.length === 5 ? `${time}:00` : time}`);
      return Number.isNaN(date.getTime()) ? "" : date.toISOString();
    });
    if (startsAt.some((value) => !value)) { setSlotError(tr("الوقت غير صالح — استخدم HH:mm")); return; }
    setSlotError("");
    const result = await run("createConsultationSlots", { typeId: slotType, startsAt }, "تمت إضافة المواعيد");
    if (result.ok) setSlotTimes("");
  }

  return (
    <div className="container dash-ui" style={{ padding: "28px 20px 70px" }}>
      <div className="admin-page-head" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <h1 className="section-title" style={{ margin: 0 }}>{tr("الاستشارات")}</h1>
        <span style={{ flex: 1 }} />
        <LocalizedLink className="btn btn-outline btn-sm" href="/dash">← {tr("لوحة التحكم")}</LocalizedLink>
      </div>
      {toast && <div role="status" className="card pad" style={{ marginBottom: 14 }}>{toast}</div>}

      <div className="grid" style={{ gap: 18 }}>
        <div className="card pad">
          <h3 className="font-head" style={{ marginBottom: 12 }}>➕ {tr("نوع استشارة")}</h3>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            <input className="input" placeholder={tr("الاسم (عربي)")} value={typeForm.title_ar || ""} onChange={(event) => setTypeForm({ ...typeForm, title_ar: event.target.value })} />
            <input className="input" placeholder="Title (EN)" value={typeForm.title_en || ""} onChange={(event) => setTypeForm({ ...typeForm, title_en: event.target.value })} />
            <input className="input" type="number" min={15} max={240} placeholder={tr("المدة (دقيقة)")} value={typeForm.duration_minutes ?? ""} onChange={(event) => setTypeForm({ ...typeForm, duration_minutes: event.target.value })} />
            <input className="input" type="number" min={0} placeholder={tr("السعر بالسنت")} value={typeForm.price_cents ?? ""} onChange={(event) => setTypeForm({ ...typeForm, price_cents: event.target.value })} />
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={!!typeForm.is_active} onChange={(event) => setTypeForm({ ...typeForm, is_active: event.target.checked })} /> {tr("مفعّلة")}</label>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="btn btn-primary" disabled={!typeForm.title_ar || busy === "upsertConsultationType"} onClick={async () => {
              const result = await run("upsertConsultationType", typeForm, "تم حفظ الاستشارة");
              if (result.ok) setTypeForm({ duration_minutes: 30, price_cents: 5000, is_active: true });
            }}>{typeForm.id ? tr("حفظ التعديل") : tr("إضافة")}</button>
            {typeForm.id && <button className="btn btn-outline" onClick={() => setTypeForm({ duration_minutes: 30, price_cents: 5000, is_active: true })}>{tr("إلغاء")}</button>}
          </div>
          <div style={{ display: "grid", gap: 6, marginTop: 14 }}>
            {types.map((type) => (
              <div key={type.id} className="admin-item" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13.5 }}>
                <div className="admin-item-head" style={{ display: "contents" }}>
                  <strong>{localizedField(lang, { ar: type.title_ar, en: type.title_en })}</strong>
                  <span className="admin-item-chips" style={{ display: "contents" }}>
                    <span className="chip">{durationLabel(type.duration_minutes, lang)}</span>
                    <span className="chip chip-gold">{money(type.price_cents)}</span>
                    <span className={`chip ${type.is_active ? "" : "chip-lock"}`}>{type.is_active ? tr("مفعّلة") : tr("موقوفة")}</span>
                  </span>
                </div>
                <span style={{ flex: 1 }} />
                <div className="admin-item-actions" style={{ display: "contents" }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setTypeForm({ ...type, is_active: type.is_active })}>{tr("تعديل")}</button>
                  <button className="btn btn-danger btn-sm" disabled={busy === "deleteConsultationType"} onClick={() => { if (window.confirm(tr("حذف النوع ومواعيده؟"))) void run("deleteConsultationType", { id: type.id }, "تم الحذف"); }}>{tr("حذف")}</button>
                </div>
              </div>
            ))}
            {types.length === 0 && <p className="muted" style={{ margin: 0 }}>{tr("لا توجد استشارات بعد.")}</p>}
          </div>
        </div>

        <div className="card pad">
          <h3 className="font-head" style={{ marginBottom: 12 }}>🗓 {tr("المواعيد المتاحة")}</h3>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            <select className="select" value={slotType} onChange={(event) => setSlotType(event.target.value)}>
              <option value="">{tr("اختر نوع الاستشارة")}</option>
              {types.filter((type) => type.is_active).map((type) => <option key={type.id} value={type.id}>{localizedField(lang, { ar: type.title_ar, en: type.title_en })}</option>)}
            </select>
            <input className="input" type="date" value={slotDate} onChange={(event) => setSlotDate(event.target.value)} />
            <input className="input" dir="ltr" placeholder="18:00, 19:00" value={slotTimes} onChange={(event) => setSlotTimes(event.target.value)} />
            <button className="btn btn-primary" disabled={!slotType || !slotDate || busy === "createConsultationSlots"} onClick={createSlots}>{tr("إضافة مواعيد")}</button>
          </div>
          {slotError && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: "8px 0 0" }}>{slotError}</p>}
          <div className="admin-slot-list" style={{ display: "grid", gap: 6, marginTop: 14, maxHeight: 320, overflowY: "auto" }}>
            {slots.map((slot) => (
              <div key={slot.id} className="admin-item" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
                <div className="admin-item-head" style={{ display: "contents" }}>
                  <span>{formatSlotDateTime(slot.starts_at, lang)}</span>
                  <span className="admin-item-chips" style={{ display: "contents" }}>
                    <span className="chip" style={{ fontSize: 10.5 }}>{typeName(slot.type_id)}</span>
                    <span className={`chip ${slot.status === "open" ? "chip-gold" : slot.status === "booked" ? "chip-accent" : "chip-lock"}`} style={{ fontSize: 10.5 }}>
                      {slot.status === "open" ? tr("متاح") : slot.status === "booked" ? tr("محجوز") : tr("مغلق")}
                    </span>
                  </span>
                </div>
                <span style={{ flex: 1 }} />
                {slot.status !== "booked" && <div className="admin-item-actions" style={{ display: "contents" }}>
                  <button className="btn btn-outline btn-sm" disabled={busy === "setConsultationSlotStatus"} onClick={() => run("setConsultationSlotStatus", { id: slot.id, status: slot.status === "open" ? "closed" : "open" }, "تم التحديث")}>{slot.status === "open" ? tr("إغلاق") : tr("فتح")}</button>
                  <button className="btn btn-danger btn-sm" disabled={busy === "deleteConsultationSlot"} onClick={() => { if (window.confirm(tr("حذف الموعد؟"))) void run("deleteConsultationSlot", { id: slot.id }, "تم الحذف"); }}>{tr("حذف")}</button>
                </div>}
              </div>
            ))}
            {slots.length === 0 && <p className="muted" style={{ margin: 0 }}>{tr("لا توجد مواعيد متاحة حالياً.")}</p>}
          </div>
        </div>

        <div className="card pad" style={{ overflowX: "auto" }}>
          <h3 className="font-head" style={{ marginBottom: 6 }}>{tr("حجوزات الاستشارات")}</h3>
          <p className="muted" style={{ margin: "0 0 12px", fontSize: 12.5 }}>{tr("تظهر هنا الحجوزات غير المؤكدة فقط.")}</p>
          <table className="table">
            <thead><tr>{["الطالب", "واتساب", "الاستشارة", "الموعد", "السعر", "الخصم", "الإجمالي", "الحالة", "إجراء"].map((item) => <th key={item}>{tr(item)}</th>)}</tr></thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id}>
                  <td><strong>{booking.name}</strong><div className="muted" style={{ fontSize: 12 }}>{booking.email}</div></td>
                  <td dir="ltr" style={{ fontSize: 13 }}><a href={`https://wa.me/${String(booking.whatsapp || "").replace(/[^0-9]/g, "")}`} target="_blank" rel="noreferrer">{booking.whatsapp}</a></td>
                  <td style={{ fontSize: 13 }}>{typeName(booking.type_id)}</td>
                  <td className="muted" style={{ fontSize: 12.5 }}>{slotLabel(booking.slot_id)}</td>
                  <td className="muted" style={{ fontSize: 13 }}>{money(booking.list_amount_cents)}</td>
                  <td className="muted" style={{ fontSize: 13 }}>{booking.discount_cents ? <>{money(booking.discount_cents)}{booking.coupon_code ? <div className="chip" style={{ fontSize: 10.5 }}>{booking.coupon_code}</div> : null}</> : tr("لا يوجد")}</td>
                  <td><strong>{money(booking.amount_cents)}</strong></td>
                  <td><span className={`chip ${booking.status === "pending" ? "chip-accent" : booking.status === "cancelled" ? "chip-lock" : "chip-gold"}`} style={{ fontSize: 10.5 }}>
                    {booking.status === "pending" ? tr("بانتظار الدفع") : booking.status === "confirmed" ? tr("مؤكد") : booking.status === "cancelled" ? tr("ملغى") : tr("مكتمل")}
                  </span></td>
                  <td>
                    {booking.status === "pending" || booking.status === "confirmed" ? (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {booking.status === "pending" && <button className="btn btn-primary btn-sm" disabled={busy === "setBookingStatus"} onClick={() => run("setBookingStatus", { id: booking.id, status: "confirmed" }, "تم تأكيد الحجز")}>{tr("تأكيد")}</button>}
                        {booking.status === "confirmed" && <button className="btn btn-accent btn-sm" disabled={busy === "setBookingStatus"} onClick={() => run("setBookingStatus", { id: booking.id, status: "completed" }, "تم الإكمال")}>{tr("إكمال")}</button>}
                        <button className="btn btn-danger btn-sm" disabled={busy === "setBookingStatus"} onClick={() => {
                          const note = window.prompt(tr("ملاحظة الإلغاء (اختياري)")) ?? "";
                          void run("setBookingStatus", { id: booking.id, status: "cancelled", note }, "تم الإلغاء");
                        }}>{tr("إلغاء")}</button>
                      </div>
                    ) : <span className="muted" style={{ fontSize: 12 }}>—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {bookings.length === 0 && <p className="muted">{tr("لا توجد استشارات بعد.")}</p>}
        </div>

        <div className="card pad">
          <h3 className="font-head" style={{ marginBottom: 8 }}>{tr("أرشيف طلبات سابقة")}</h3>
          {requests.length === 0 ? <p className="muted" style={{ margin: 0 }}>{tr("لا توجد طلبات استشارة.")}</p> : (
            <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
              {requests.map((request) => (
                <div key={request.id} className="admin-item admin-request-row" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <div className="admin-item-head" style={{ display: "contents" }}>
                    <strong>{request.name}</strong>
                    <span className="admin-item-chips" style={{ display: "contents" }}>
                      <a className="muted" href={`mailto:${request.email}`}>{request.email}</a>
                      <span className="chip" style={{ fontSize: 10.5 }}>{request.status}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
