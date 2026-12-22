"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { localizeApiError } from "@/lib/i18n";
import { readApiResponse } from "@/lib/client-api";
import dynamic from "next/dynamic";

const LetterField = dynamic(() => import("@/components/LetterField"), { ssr: false });
const presets = [5, 10, 25, 50, 100];

export default function DonateForm({ stripeEnabled, demoPayment }: { stripeEnabled: boolean; demoPayment: boolean }) {
  const { tr, lang } = useLang();
  const [amount, setAmount] = useState(10);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDone(new URLSearchParams(window.location.search).get("thanks") === "1");
  }, []);

  async function donate(demoCard = false) {
    if (busy) return;
    const value = custom ? Number(custom) : amount;
    setErr("");
    if (!Number.isFinite(value) || value < 1) { setErr(localizeApiError(lang, "أدخل مبلغاً صحيحاً", "donation")); return; }
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/stripe/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "donation", amountCents: Math.round(value * 100), name, email, ...(demoCard ? { demoCard: true } : {}) }) });
      const result = await readApiResponse(res, (data) => typeof data.url === "string" && data.url.length > 0);
      if (result.ok && typeof result.data.url === "string" && result.data.url) window.location.href = result.data.url;
      else setErr(localizeApiError(lang, result.ok ? undefined : result.error, "donation"));
    } catch {
      setErr(localizeApiError(lang, undefined, "donation"));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <LetterField />
    <div className="container letter-field-content" style={{ maxWidth: 640, paddingBlock: "clamp(48px, 7vw, 96px)" }}>
    <div className="chapter-head">
      <span className="eyebrow">{tr("تبرع")}</span>
      <h1 className="section-title">{tr("ادعم المنصة 🎁")}</h1>
      <p className="section-sub">{tr("تبرعك يساعدنا على إنتاج محتوى تعليمي مجاني بجودة عالية.")}</p>
    </div>
    {!stripeEnabled ? <div className="card pad" style={{ textAlign: "center" }}><span className="empty-state-mark" aria-hidden="true">م</span><p style={{ fontWeight: 500, marginTop: 8 }}>{tr("الدفع غير متاح حالياً، حاول مرة أخرى لاحقاً.")}</p></div>
    : done ? <div className="card pad" style={{ textAlign: "center", display: "grid", justifyItems: "center", gap: 10 }}><span className="empty-state-mark" aria-hidden="true">✓</span><p>{tr("تم استلام تأكيد التبرع، شكراً لدعمك.")}</p><button className="btn btn-outline" onClick={() => { setDone(false); setErr(""); }}>{tr("تبرع آخر")}</button></div> : <div className="card pad" style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{presets.map((item) => <button key={item} className={`btn btn-sm ${amount === item && !custom ? "btn-primary" : "btn-outline"}`} onClick={() => { setAmount(item); setCustom(""); setErr(""); }}>${item}</button>)}<input className="input" style={{ maxWidth: 120 }} type="number" min={1} step="0.01" placeholder={tr("مبلغ آخر")} value={custom} onChange={(e) => { setCustom(e.target.value); setErr(""); }} /></div>
      <div><label className="label">{tr("الاسم (اختياري)")}</label><input className="input" value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} /></div>
      <div><label className="label">{tr("البريد (اختياري)")}</label><input className="input" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} /></div>
      {err && <div role="alert" style={{ color: "var(--danger)" }}>{err}</div>}
      <button className="btn btn-accent" disabled={busy} onClick={() => donate(demoPayment)}>{busy ? tr("جارٍ التحويل…") : tr("تبرع الآن")}</button>
      {demoPayment && <p className="muted" style={{ fontSize: 13, margin: 0 }}>{tr("وضع الاختبار: تُملأ بطاقة Stripe التجريبية تلقائياً في صفحة الدفع.")}</p>}
      {!demoPayment && <p className="muted" style={{ fontSize: 13, margin: 0 }}>{tr("الدفع الآمن عبر Stripe.")}</p>}
    </div>}
  </div>
  </>;
}
