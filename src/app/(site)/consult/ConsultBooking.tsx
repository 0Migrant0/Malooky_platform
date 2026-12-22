"use client";

import { useMemo, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { localizeApiError } from "@/lib/i18n";
import { readApiResponse } from "@/lib/client-api";
import { money } from "@/lib/ui";
import { durationLabel, formatSlotDateTime } from "@/lib/consultations";
import type { ConsultationSlot, ConsultationType } from "@/lib/types";
import dynamic from "next/dynamic";

const LetterField = dynamic(() => import("@/components/LetterField"), { ssr: false });

type Quote = { code: string; discountCents: number; totalCents: number } | null;

export default function ConsultBooking({
  types,
  slots,
  user,
}: {
  types: ConsultationType[];
  slots: ConsultationSlot[];
  user: { name: string; email: string; whatsapp: string };
}) {
  const { lang, tr } = useLang();
  const [typeId, setTypeId] = useState(types[0]?.id || "");
  const [slotId, setSlotId] = useState("");
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [whatsapp, setWhatsapp] = useState(user.whatsapp);
  const [note, setNote] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState<Quote>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [errorFallback, setErrorFallback] = useState("");
  const [success, setSuccess] = useState<{ id: string; label: string; totalCents: number; discountCents: number } | null>(null);

  const selectedType = types.find((type) => type.id === typeId) || null;
  const typeSlots = useMemo(() => slots.filter((slot) => slot.type_id === typeId), [slots, typeId]);
  const selectedSlot = typeSlots.find((slot) => slot.id === slotId) || null;
  const listCents = selectedType?.price_cents ?? 0;
  const discountCents = quote?.discountCents ?? 0;
  const totalCents = quote?.totalCents ?? listCents;

  function resetQuote() {
    setQuote(null);
  }

  async function applyCoupon() {
    const code = couponCode.trim();
    if (!code || !selectedType) return;
    setQuoteBusy(true);
    setError(null);
    setErrorFallback("");
    try {
      const response = await fetch("/api/coupon/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, kind: "consultation", id: selectedType.id }),
      });
      const result = await readApiResponse(response, (data) => data.ok === true);
      if (!result.ok) {
        setQuote(null);
        setError(result.error);
        return;
      }
      setQuote({
        code: String(result.data.code || code),
        discountCents: Number(result.data.discountCents || 0),
        totalCents: Number(result.data.totalCents ?? listCents),
      });
    } catch {
      setError(undefined);
    } finally {
      setQuoteBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!selectedSlot) {
      setErrorFallback(tr("اختر الموعد"));
      return;
    }
    if (!whatsapp.trim()) {
      setErrorFallback(tr("رقم الواتساب (مطلوب)"));
      return;
    }
    setBusy(true);
    setError(null);
    setErrorFallback("");
    try {
      const response = await fetch("/api/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId: selectedSlot.id,
          name,
          email,
          whatsapp,
          note,
          couponCode: quote?.code || "",
        }),
      });
      const result = await readApiResponse(response, (data) => data.ok === true && Boolean(data.booking));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const booking = result.data.booking as Record<string, unknown>;
      setSuccess({
        id: String(booking.id || ""),
        label: String(booking.startsAtLabel || ""),
        totalCents: Number(booking.totalCents ?? totalCents),
        discountCents: Number(booking.discountCents ?? discountCents),
      });
    } catch {
      setError(undefined);
    } finally {
      setBusy(false);
    }
  }

  if (success) {
    return (
      <div className="container" style={{ maxWidth: 640, paddingBlock: "clamp(48px, 7vw, 96px)" }}>
        <div className="auth-card" style={{ textAlign: "center", justifyItems: "center", gap: 12 }}>
          <span className="empty-state-mark" aria-hidden="true">✓</span>
          <h1 className="section-title" style={{ margin: 0 }}>{tr("تم استلام حجزك")}</h1>
          <p className="muted" style={{ margin: 0 }}>{tr("بانتظار تأكيد الإدارة بعد الدفع")}</p>
          <div style={{ display: "grid", gap: 6, fontSize: 15 }}>
            {success.label && <div>🗓 {success.label}</div>}
            <div>💳 {tr("الدفع المطلوب")}: <strong>{money(success.totalCents)}</strong></div>
            {success.discountCents > 0 && <div className="muted">{tr("الخصم")}: {money(success.discountCents)}</div>}
            <div className="muted" style={{ fontSize: 12 }}>#{success.id.slice(0, 8)}</div>
          </div>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>{tr("يجب أن يكون رقم الهاتف فعّالاً على واتساب")}</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <LetterField />
    <div className="container consult-stage letter-field-content" style={{ maxWidth: 800, paddingBlock: "clamp(40px, 6vw, 88px)" }}>
      <div className="consult-content">
      <div className="chapter-head">
        <span className="eyebrow">{tr("الاستشارات")}</span>
        <h1 className="section-title">{tr("حجز استشارة")}</h1>
        <p className="section-sub">{tr("اختر نوع الاستشارة والموعد، وسنتواصل معك على واتساب بعد تأكيد الدفع.")}</p>
      </div>

      {types.length === 0 ? (
        <div className="card pad" style={{ marginTop: 22 }}><p className="muted" style={{ margin: 0 }}>{tr("لا توجد استشارات بعد.")}</p></div>
      ) : (
        <form onSubmit={submit} className="card pad" style={{ display: "grid", gap: 18, marginTop: 8 }}>
          <div>
            <label className="label">{tr("اختر نوع الاستشارة")}</label>
            <div style={{ display: "grid", gap: 8 }}>
              {types.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  className={`btn ${typeId === type.id ? "btn-primary" : "btn-outline"}`}
                  style={{ justifyContent: "space-between", textAlign: "start" }}
                  onClick={() => { setTypeId(type.id); setSlotId(""); resetQuote(); }}
                >
                  <span>{lang === "ar" ? type.title_ar : type.title_en || type.title_ar}</span>
                  <span style={{ fontSize: 13, opacity: 0.85 }}>{durationLabel(type.duration_minutes, lang)} · {money(type.price_cents)}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">{tr("اختر الموعد")}</label>
            {typeSlots.length === 0 ? (
              <p className="muted" style={{ margin: 0, fontSize: 14 }}>{tr("لا توجد مواعيد متاحة حالياً.")}</p>
            ) : (
              <select className="select" value={slotId} onChange={(event) => { setSlotId(event.target.value); resetQuote(); }} required>
                <option value="">{tr("اختر الموعد")}</option>
                {typeSlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>{formatSlotDateTime(slot.starts_at, lang)}</option>
                ))}
              </select>
            )}
          </div>

          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
            <input className="input" placeholder={tr("الاسم")} value={name} onChange={(event) => setName(event.target.value)} required />
            <input className="input" type="email" placeholder={tr("البريد الإلكتروني")} value={email} onChange={(event) => setEmail(event.target.value)} required />
            <input className="input" dir="ltr" placeholder={tr("رقم الواتساب (مطلوب)")} value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} required />
          </div>
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>⚠️ {tr("يجب أن يكون رقم الهاتف فعّالاً على واتساب")}</p>

          <textarea className="input" rows={3} placeholder={tr("ملاحظات (اختياري)")} value={note} onChange={(event) => setNote(event.target.value)} />

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder={tr("كود الخصم")} value={couponCode} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); resetQuote(); }} />
            <button className="btn btn-outline" type="button" disabled={!couponCode.trim() || !selectedType || quoteBusy} onClick={applyCoupon}>
              {quoteBusy ? "…" : tr("تطبيق")}
            </button>
          </div>

          <div className="card" style={{ background: "var(--primary-soft)", padding: 14, display: "grid", gap: 6, fontSize: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>{tr("السعر")}</span><span>{money(listCents)}</span></div>
            {discountCents > 0 && <div style={{ display: "flex", justifyContent: "space-between", color: "var(--success)" }}><span>{tr("الخصم")}</span><span>−{money(discountCents)}</span></div>}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><span>{tr("الدفع المطلوب")}</span><span>{money(totalCents)}</span></div>
          </div>

          {(error !== null || errorFallback) && (
            <div role="alert" style={{ color: "var(--danger)", fontSize: 13.5 }}>
              {errorFallback || localizeApiError(lang, error, "booking")}
            </div>
          )}

          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>⏳ {tr("الحجز غير المؤكد يُلغى تلقائياً بعد 3 ساعات.")}</p>

          <button className="btn btn-primary" type="submit" disabled={busy || !selectedType || !typeSlots.length}>
            {busy ? tr("جارٍ الإرسال…") : tr("تأكيد الحجز")}
          </button>
        </form>
      )}
      </div>
    </div>
    </>
  );
}
