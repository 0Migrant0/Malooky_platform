/**
 * طبقة الوصول للبيانات — تعمل على قاعدة Freebuff D1 (SQLite) بدل Supabase.
 * تحتفظ الوحدة بالأسماء القديمة (supabaseAdmin, supabaseAuth…) حتى لا تتغير بقية الملفات،
 * والواجهة المستخدمة منها هي نفس واجهة PostgREST تقريباً: from().select().eq()…، rpc(), storage.
 */
import { createQuery, runRpc, type DbClient } from "@/lib/d1/client";
import { auth, bootstrapAdmin } from "@/lib/d1/auth";
import { storage } from "@/lib/d1/storage";
import { DbConfigurationError, getBindings, getDb } from "@/lib/d1/env";

export const SupabaseConfigurationError = DbConfigurationError;

let bootstrap: Promise<void> | null = null;

/** ينشئ المخطط ويضيف حساب الأدمن من متغيري البيئة عند أول طلب (مرة لكل نسخة Worker). */
function ensureBootstrap(): void {
  if (bootstrap) return;
  bootstrap = Promise.all([getDb(), getBindings()])
    .then(([db, env]) => bootstrapAdmin(db, env))
    .catch(() => {
      bootstrap = null;
    });
}

function client(): DbClient {
  ensureBootstrap();
  return { from: createQuery, rpc: runRpc, auth, storage };
}

/** عميل المتصفح لم يبقَ له استخدام؛ يُعاد العميل نفسه لتفادي كسر الاستيرادات. */
export function supabaseBrowser(): DbClient {
  return client();
}

/** عميل الخادم (كل الاستعلامات تمر عبر الخادم فقط). */
export function supabaseAdmin(): DbClient {
  return client();
}

/** عميل المصادقة — نفس العميل لأن الجلسات تُدار محلياً. */
export function supabaseAdminAuth(): DbClient {
  return client();
}

export function supabaseAuth(): DbClient {
  return client();
}

export type SessionRole = "admin" | "student";
export type SessionUser = { id: string; email: string; role: SessionRole };
export type RefreshedSession = { access_token: string; refresh_token: string };
export type ResolvedSession = { user: SessionUser | null; refreshedSession: RefreshedSession | null };
export type SessionOptions = { throwOnError?: boolean; refresh?: boolean };

type AuthProbe = { user: { id: string; email: string } | null; unauthorized: boolean; error?: unknown };

async function probeUser(admin: DbClient, token: string): Promise<AuthProbe> {
  const { data, error } = await admin.auth.getUser(token);
  if (error) {
    if (error.status === 401 || error.status === 403) return { user: null, unauthorized: true };
    return { user: null, unauthorized: false, error };
  }
  if (!data.user) return { user: null, unauthorized: false };
  return { user: { id: data.user.id, email: data.user.email || "" }, unauthorized: false };
}

async function readRole(admin: DbClient, userId: string, throwOnError?: boolean): Promise<SessionRole> {
  const { data, error } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (error && throwOnError) throw error;
  return data?.role === "admin" ? "admin" : "student";
}

/**
 * يقرأ جلسة الطلب من الكوكي. عند تمرير refresh:true، يُجدّد توكن الوصول المنتهي عبر
 * sb-refresh-token ويعيد التوكنات الجديدة ليحفظها المسار في كوكي الاستجابة.
 */
export async function resolveUserSession(options: SessionOptions = {}): Promise<ResolvedSession> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  const token = store.get("sb-access-token")?.value || store.get("sb:token")?.value || null;
  if (!token) return { user: null, refreshedSession: null };

  const db = supabaseAdmin();
  let probe = await probeUser(db, token);
  let refreshedSession: RefreshedSession | null = null;

  if (probe.unauthorized && options.refresh) {
    const refreshToken = store.get("sb-refresh-token")?.value || null;
    if (refreshToken) {
      const { data, error } = await db.auth.refreshSession({ refresh_token: refreshToken });
      if (!error && data.session) {
        refreshedSession = { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
        probe = await probeUser(db, data.session.access_token);
      }
    }
  }

  if (probe.error && options.throwOnError) throw probe.error;
  if (!probe.user) return { user: null, refreshedSession };
  const role = await readRole(supabaseAdmin(), probe.user.id, options.throwOnError);
  return { user: { ...probe.user, role }, refreshedSession };
}

/** استخرج المستخدم الحالي من كوكي الطلب (server side) — دون تجديد الجلسة. */
export async function getUserFromCookies(options: SessionOptions = {}): Promise<SessionUser | null> {
  const { user } = await resolveUserSession({ ...options, refresh: false });
  return user;
}
