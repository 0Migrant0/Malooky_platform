"use client";

import Link from "@/components/LocalizedLink";
import { useLang } from "@/components/LangProvider";

export default function DashboardConsults() {
  const { tr } = useLang();
  return (
    <div className="card pad" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div style={{ flex: 1 }}>
        <h3 className="font-head" style={{ margin: 0 }}>{tr("حجوزات الاستشارات")}</h3>
        <p className="muted" style={{ margin: "4px 0 0", fontSize: 13.5 }}>{tr("أنواع الاستشارات والمواعيد والحجوزات وأرشيف الطلبات تُدار من صفحة الاستشارات.")}</p>
      </div>
      <Link className="btn btn-primary" href="/dash/consultations">{tr("إدارة الاستشارات")} ←</Link>
    </div>
  );
}
