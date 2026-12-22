"use client";

import { useState } from "react";
import Link from "@/components/LocalizedLink";
import { money } from "@/lib/ui";
import { useLang } from "@/components/LangProvider";
import { localizeApiError, type ApiErrorContext } from "@/lib/i18n";
import { localizedPath } from "@/lib/locale-path";
import { readApiResponse } from "@/lib/client-api";

type Quote = { code: string; discountCents: number; totalCents: number } | null;

export default function EnrollBox({
  courseId,
  slug,
  priceCents,
  isFree,
  loggedIn,
  enrolled,
  stripeEnabled,
  demoPayment,
  manualEnabled,
}: {
  courseId: string;
  slug: string;
  priceCents: number | null;
  isFree: boolean;
  loggedIn: boolean;
  enrolled: boolean;
  stripeEnabled: boolean;
  demoPayment: boolean;
  manualEnabled: boolean;
}) {
  const { lang, tr } = useLang();
  const signedIn = loggedIn;
  const [mode, setMode] = useState<"stripe" | "whatsapp">(stripeEnabled ? "stripe" : "whatsapp");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ source: unknown; context: ApiErrorContext } | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [wa, setWa] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState<Quote>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [submitted, setSubmitted] = useState<{ id: string; totalCents: number } | null>(null);

  const price = priceCents != null ? priceCents : 0;
  const total = quote?.totalCents ?? price;

  if (enrolled) {
    return (
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 34 }}>✅</div>
        <p style={{ fontWeight: 600, marginTop: 8 }}>{tr("أنت مسجّل في هذا الكورس")}</p>
        <Link className="btn btn-primary" style={{ width: "100%", marginTop: 14 }} href={`/learn/${slug}`}>
          {tr("متابعة التعلم")}
        </Link>
      </div>
    );
  }

  async function goStripe(demoCard = false) {
    if (busy) return;
    if (!signedIn) {
      window.location.href = localizedPath(lang, `/login?next=/courses/${slug}`);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "course", courseId, ...(demoCard ? { demoCard: true } : {}) }),
      });
      const result = await readApiResponse(res, (data) => typeof data.url === "string" && data.url.length > 0);
      if (result.ok && typeof result.data.url === "string" && result.data.url) window.location.href = result.data.url;
      else setErr({ source: result.ok ? undefined : result.error, context: "checkout" });
    } catch {
      setErr({ source: undefined, context: "checkout" });
    } finally {
      setBusy(false);
    }
  }

  async function applyCoupon() {
    const code = couponCode.trim();
    if (!code) return;
    setQuoteBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/coupon/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, kind: "course", id: courseId }),
      });
      const result = await readApiResponse(res, (data) => data.ok === true);
      if (!result.ok) {
        setQuote(null);
        setErr({ source: result.error, context: "coupon" });
        return;
      }
      setQuote({
        code: String(result.data.code || code),
        discountCents: Number(result.data.discountCents || 0),
        totalCents: Number(result.data.totalCents ?? price),
      });
    } catch {
      setErr({ source: undefined, context: "coupon" });
    } finally {
      setQuoteBusy(false);
    }
  }

  async function submitManual(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!signedIn) {
      window.location.href = localizedPath(lang, `/login?next=/courses/${slug}`);
      return;
    }
    if (!proof || !wa.trim()) {
      setErr({ source: "ارفع صورة إثبات التحويل واكتب رقم واتساب", context: "manual-order" });
      return;
    }
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    fd.set("courseId", courseId);
    fd.set("whatsapp", wa);
    fd.set("fullName", fullName);
    fd.set("email", email);
    fd.set("proof", proof);
    if (quote?.code) fd.set("couponCode", quote.code);
    try {
      const res = await fetch("/api/manual-order", { method: "POST", body: fd });
      const result = await readApiResponse(res, (data) => data.ok === true);
      if (result.ok) {
        setSubmitted({ id: String(result.data.orderId || ""), totalCents: Number(result.data.amountCents ?? total) });
      } else setErr({ source: result.error, context: "manual-order" });
    } catch {
      setErr({ source: undefined, context: "manual-order" });
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 34 }}>✅</div>
        <p style={{ fontWeight: 600, marginTop: 8 }}>{tr("تم استلام طلبك!")}</p>
        <p className="muted" style={{ fontSize: 14 }}>
          {tr("سيتم تفعيل وصولك بعد مراجعة الإدارة — وسنتواصل معك على واتساب.")}
        </p>
        <p className="muted" style={{ fontSize: 12 }}>#{submitted.id.slice(0, 8)} · {money(submitted.totalCents)}</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <span className="price-figure" style={{ fontSize: 42, color: "var(--primary)" }}>
          {isFree ? tr("مجاني") : money(total)}
        </span>
        {!isFree && quote && quote.discountCents > 0 && (
          <span className="muted" style={{ fontSize: 13, textDecoration: "line-through" }}>{money(price)}</span>
        )}
        {!isFree && <span className="muted" style={{ fontSize: 13 }}>{tr("دفعة واحدة — وصول دائم")}</span>}
      </div>

      {isFree ? (
        <button className="btn btn-primary" style={{ width: "100%", marginTop: 16 }} disabled={busy} onClick={() => goStripe()}>
          {signedIn ? tr("سجّل الآن مجاناً") : tr("سجّل للدخول أولاً")}
        </button>
      ) : (
        <>
          {stripeEnabled && (
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button className={`btn btn-sm ${mode === "stripe" ? "btn-primary" : "btn-outline"}`} style={{ flex: 1 }} onClick={() => { setMode("stripe"); setErr(null); }}>
                {tr("بطاقة / Stripe")}
              </button>
              <button className={`btn btn-sm ${mode === "whatsapp" ? "btn-primary" : "btn-outline"}`} style={{ flex: 1 }} onClick={() => { setMode("whatsapp"); setErr(null); }}>
                {tr("تحويل + واتساب")}
              </button>
            </div>
          )}

          {stripeEnabled && mode === "stripe" ? (
            <>
              <button className="btn btn-primary" style={{ width: "100%", marginTop: 14 }} disabled={busy} onClick={() => goStripe(demoPayment)}>
                {busy ? "…" : signedIn ? tr("اشترك الآن") : tr("سجّل للدخول أولاً")}
              </button>
              {demoPayment && (
                <p className="muted" style={{ fontSize: 12.5, margin: "8px 0 0" }}>
                  {tr("وضع الاختبار: تُملأ بطاقة Stripe التجريبية تلقائياً في صفحة الدفع.")}
                </p>
              )}
            </>
          ) : manualEnabled ? (
            <form onSubmit={submitManual} style={{ display: "grid", gap: 10, marginTop: 14 }}>
              <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
                {tr("حوّل المبلغ على الحساب الموضح، ثم ارفع صورة الإيصال وسنتواصل معك على واتساب لتفعيل الوصول.")}
              </p>
              <input className="input" placeholder={tr("الاسم")} value={fullName} onChange={(e) => { setFullName(e.target.value); setErr(null); }} required />
              <input className="input" type="email" placeholder={tr("البريد الإلكتروني")} value={email} onChange={(e) => { setEmail(e.target.value); setErr(null); }} required />
              <input className="input" dir="ltr" placeholder={tr("رقم الواتساب")} value={wa} onChange={(e) => { setWa(e.target.value); setErr(null); }} required />
              <input
                type="file"
                accept="image/*"
                className="input"
                onChange={(e) => { setProof(e.target.files?.[0] || null); setErr(null); }}
                required
              />
              <div style={{ display: "flex", gap: 8 }}>
                <input className="input" style={{ flex: 1 }} placeholder={tr("كود الخصم")} value={couponCode} onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setQuote(null); setErr(null); }} />
                <button className="btn btn-outline btn-sm" type="button" disabled={!couponCode.trim() || quoteBusy} onClick={applyCoupon}>
                  {quoteBusy ? "…" : tr("تطبيق")}
                </button>
              </div>
              {quote && quote.discountCents > 0 && (
                <div className="muted" style={{ fontSize: 13 }}>
                  {tr("الخصم")}: {money(quote.discountCents)} · {tr("الإجمالي")}: <strong>{money(quote.totalCents)}</strong>
                </div>
              )}
              <button className="btn btn-accent" disabled={busy} type="submit">
                {busy ? tr("جارٍ الإرسال…") : tr("إرسال الطلب مع الإثبات")}
              </button>
            </form>
          ) : (
            <p className="muted" style={{ marginTop: 14, fontSize: 14 }}>{tr("الدفع غير متاح حالياً، حاول مرة أخرى لاحقاً.")}</p>
          )}
          {err && <div role="alert" style={{ color: "var(--danger)", fontSize: 13.5 }}>{localizeApiError(lang, err.source, err.context)}</div>}
        </>
      )}
      <hr className="hr" />
      <div className="muted" style={{ fontSize: 13, display: "grid", gap: 6 }}>
        <div>{tr("🔒 فيديوهات مشفّرة — لا يمكن تحميلها")}</div>
        <div>{tr("⭐ فيد باك شخصي")}</div>
        <div>{tr("♾️ وصول دائم للمحتوى")}</div>
      </div>
    </div>
  );
}
