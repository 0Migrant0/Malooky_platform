"use client";

import Link from "@/components/LocalizedLink";
import { useState } from "react";
import { useLang } from "@/components/LangProvider";
import { localizeApiError } from "@/lib/i18n";
import { localizedPath } from "@/lib/locale-path";
import { readApiResponse } from "@/lib/client-api";

export default function LoginPage() {
  const { tr, lang } = useLang();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await readApiResponse(res, (data) => data.ok === true && (data.role === "admin" || data.role === "student"));
      if (!result.ok) {
        setErr(result.error);
        return;
      }
      window.location.href = localizedPath(lang, result.data.role === "admin" ? "/dash" : "/my");
    } catch {
      setErr(undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page-narrow">
      <div className="auth-card">
        <span className="eyebrow">{tr("ملوكي")}</span>
        <h1 className="section-title">{tr("الدخول إلى ملوكي")}</h1>
        <p className="muted" style={{ margin: "4px 0 0" }}>
          {tr("تابع تقدمك وكمّل من حيث توقفت.")}
        </p>
        <form onSubmit={submit} className="auth-form">
          <div>
            <label className="label" htmlFor="login-email">{tr("البريد الإلكتروني")}</label>
            <input id="login-email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => { setEmail(e.target.value); setErr(null); }} placeholder="you@example.com" />
          </div>
          <div>
            <label className="label" htmlFor="login-password">{tr("كلمة المرور")}</label>
            <input id="login-password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => { setPassword(e.target.value); setErr(null); }} placeholder="••••••••" />
          </div>
          {err !== null && <div role="alert" style={{ color: "var(--danger)", fontSize: 14 }}>{localizeApiError(lang, err, "login")}</div>}
          <button className="btn btn-primary btn-lg" disabled={busy} type="submit">
            {busy ? tr("جارٍ الدخول…") : tr("دخول")}
          </button>
        </form>
        <p className="muted" style={{ marginTop: 20, marginBottom: 0, fontSize: 14 }}>
          {tr("ليس لديك حساب؟ أنشئ حساباً جديداً.")} <Link className="link-arrow" style={{ marginInlineStart: 6 }} href="/signup">{tr("إنشاء حساب")}</Link>
        </p>
      </div>
    </div>
  );
}
