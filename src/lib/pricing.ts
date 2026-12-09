import type { SupabaseClient } from "@supabase/supabase-js";

export type PurchaseKind = "course" | "package" | "level" | "consultation";

export type PurchaseTarget =
  | { ok: true; kind: PurchaseKind; id: string; label: string; listCents: number }
  | { ok: false; notFound: boolean };

type Row = Record<string, unknown>;

/**
 * Resolves the price from the database for the product being bought.
 * Unpublished courses, inactive packages and inactive consultation types are refused.
 */
export async function resolvePurchase(db: SupabaseClient, kind: PurchaseKind, id: string): Promise<PurchaseTarget> {
  if (!id) return { ok: false, notFound: true };

  if (kind === "course") {
    const { data, error } = await db.from("courses").select("id,title_ar,price_cents,is_free,is_published").eq("id", id).eq("is_published", true).maybeSingle();
    if (error || !data) return { ok: false, notFound: !error };
    const row = data as Row;
    return { ok: true, kind, id, label: String(row.title_ar || ""), listCents: Math.max(0, Number(row.price_cents || 0)) };
  }

  if (kind === "package") {
    const { data, error } = await db.from("packages").select("id,title_ar,price_cents,is_active").eq("id", id).eq("is_active", true).maybeSingle();
    if (error || !data) return { ok: false, notFound: !error };
    const row = data as Row;
    return { ok: true, kind, id, label: String(row.title_ar || ""), listCents: Math.max(0, Number(row.price_cents || 0)) };
  }

  if (kind === "level") {
    const { data, error } = await db.from("levels").select("id,course_id,title_ar,price_cents").eq("id", id).maybeSingle();
    if (error || !data) return { ok: false, notFound: !error };
    const level = data as Row;
    let listCents = level.price_cents == null ? null : Number(level.price_cents);
    if (listCents == null) {
      const { data: course } = await db.from("courses").select("price_cents,is_published").eq("id", String(level.course_id)).eq("is_published", true).maybeSingle();
      if (!course) return { ok: false, notFound: true };
      listCents = Number((course as Row).price_cents || 0);
    }
    return { ok: true, kind, id, label: String(level.title_ar || ""), listCents: Math.max(0, listCents) };
  }

  const { data, error } = await db.from("consultation_types").select("id,title_ar,price_cents,is_active").eq("id", id).eq("is_active", true).maybeSingle();
  if (error || !data) return { ok: false, notFound: !error };
  const row = data as Row;
  return { ok: true, kind: "consultation", id, label: String(row.title_ar || ""), listCents: Math.max(0, Number(row.price_cents || 0)) };
}
