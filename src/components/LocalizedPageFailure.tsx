"use client";

import { useLang } from "@/components/LangProvider";
import type { PageDataFailure } from "@/lib/page-data";

export default function LocalizedPageFailure({ reason }: { reason: PageDataFailure }) {
  const { tr } = useLang();
  const message = reason === "unconfigured"
    ? "الخدمة غير مهيأة حالياً، حاول مرة أخرى لاحقاً."
    : "تعذّر تحميل هذه الصفحة، حاول مرة أخرى.";

  return (
    <section className="container" role="alert" aria-live="assertive">
      <div className="empty-state" style={{ marginTop: "clamp(32px, 5vw, 64px)", border: "1px solid var(--border)" }}>
        <span className="empty-state-mark" aria-hidden="true">م</span>
        <p className="muted" style={{ margin: 0, maxWidth: 460 }}>{tr(message)}</p>
        <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>
          {tr("إعادة المحاولة")}
        </button>
      </div>
    </section>
  );
}
