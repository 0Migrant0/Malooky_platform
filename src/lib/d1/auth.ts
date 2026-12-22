/** مصادقة محلية على D1 بدل GoTrue: كلمات مرور PBKDF2 وجلسات برموز عشوائية. */
import { getDb, type D1Like } from "./env";
import { createQuery, type DbError, type DbResponse } from "./client";

export type AuthUser = { id: string; email: string };
export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: "bearer";
  user: AuthUser;
};

const ACCESS_TTL_SECONDS = 60 * 60;
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 14;
// Cloudflare Workers يرفض PBKDF2 فوق 100000 تكرار.
const ITERATIONS = 100_000;

function randomToken(bytes = 32): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (value) => value.toString(16).padStart(2, "0")).join("");
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (value) => value.toString(16).padStart(2, "0")).join("");
}

async function derive(password: string, saltHex: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(saltHex), iterations },
    key,
    256,
  );
  return toHex(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomToken(16);
  const hash = await derive(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${salt}$${hash}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split("$");
  if (scheme !== "pbkdf2" || !salt || !hash) return false;
  const candidate = await derive(password, salt, Number(iterations) || ITERATIONS);
  if (candidate.length !== hash.length) return false;
  let diff = 0;
  for (let index = 0; index < candidate.length; index += 1) {
    diff |= candidate.charCodeAt(index) ^ hash.charCodeAt(index);
  }
  return diff === 0;
}

function authError(message: string, status: number, code?: string): DbError {
  return { message, status, code };
}

async function createSession(db: D1Like, user: AuthUser): Promise<AuthSession> {
  const access = randomToken();
  const refresh = randomToken();
  const now = Date.now();
  await db
    .prepare(
      `insert into "auth_sessions" ("access_token","refresh_token","user_id","expires_at","created_at") values (?, ?, ?, ?, ?)`,
    )
    .bind(access, refresh, user.id, new Date(now + ACCESS_TTL_SECONDS * 1000).toISOString(), new Date(now).toISOString())
    .run();
  // Opportunistic cleanup: drop sessions whose refresh token has expired. Never block a new session on it.
  await cleanupExpiredSessions(db).catch(() => undefined);
  return {
    access_token: access,
    refresh_token: refresh,
    expires_in: ACCESS_TTL_SECONDS,
    token_type: "bearer",
    user,
  };
}

/**
 * حذف الجلسات المنتهية: صلاحية refresh token هي 14 يوماً من الإنشاء،
 * وexpires_at يخزّن انتهاء access token (ساعة واحدة)؛ لذلك تنتهي الجلسة كلياً عندما
 * يصبح expires_at <= الآن - (14 يوماً - ساعة).
 */
export async function cleanupExpiredSessions(db: D1Like): Promise<void> {
  const cutoff = new Date(Date.now() - (REFRESH_TTL_SECONDS - ACCESS_TTL_SECONDS) * 1000).toISOString();
  await db.prepare(`delete from "auth_sessions" where "expires_at" <= ?`).bind(cutoff).run();
}

export async function findUserByEmail(email: string): Promise<Record<string, unknown> | null> {
  const db = await getDb();
  return db.prepare(`select * from "auth_users" where "email" = ?`).bind(email.trim().toLowerCase()).first();
}

export async function createUserRecord(
  email: string,
  password: string,
  fullName?: string,
  role: "admin" | "student" = "student",
): Promise<{ user: AuthUser } | { error: DbError }> {
  const db = await getDb();
  const normalized = email.trim().toLowerCase();
  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  try {
    await db
      .prepare(`insert into "auth_users" ("id","email","password_hash","created_at") values (?, ?, ?, ?)`)
      .bind(id, normalized, passwordHash, new Date().toISOString())
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE constraint failed/i.test(message)) {
      return { error: authError("User already registered", 422, "email_exists") };
    }
    return { error: { message } };
  }
  const profile = await createQuery("profiles").insert({ id, email: normalized, full_name: fullName || null, role });
  if (profile.error) return { error: profile.error };
  return { user: { id, email: normalized } };
}

/** أول مستخدم يُنشأ من متغيري البيئة ADMIN_EMAIL/ADMIN_PASSWORD حين تكون القاعدة فارغة. */
export async function bootstrapAdmin(
  db: D1Like,
  env: { ADMIN_EMAIL?: string; ADMIN_PASSWORD?: string } = {},
): Promise<void> {
  const email = (env.ADMIN_EMAIL || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || "";
  if (!email || password.length < 8) return;
  const existing = await db.prepare(`select "id" from "auth_users" where "email" = ?`).bind(email).first<{ id: string }>();
  if (existing) {
    // حساب موجود: يضمن وجود صف profile بدور admin (يصلح أي فشل جزئي سابق).
    await db
      .prepare(
        `insert into "profiles" ("id","email","full_name","role","created_at") values (?, ?, ?, 'admin', ?)
         on conflict ("id") do update set "role" = 'admin', "email" = excluded."email"`,
      )
      .bind(existing.id, email, "Admin", new Date().toISOString())
      .run();
    return;
  }
  const count = await db.prepare(`select count(*) as total from "auth_users"`).first<{ total: number }>();
  // لا نضيف حساباً ثانياً حين توجد حسابات أخرى بالفعل.
  if (Number(count?.total ?? 0) > 0) return;
  await createUserRecord(email, password, "Admin", "admin");
}

export type AuthApi = {
  signUp(input: { email: string; password: string }): Promise<DbResponse<{ user: AuthUser | null; session: AuthSession | null }>>;
  signInWithPassword(input: {
    email: string;
    password: string;
  }): Promise<DbResponse<{ user: AuthUser | null; session: AuthSession | null }>>;
  refreshSession(input: { refresh_token: string }): Promise<DbResponse<{ session: AuthSession | null }>>;
  /** Deletes the session row(s) for these tokens so a copied cookie stops working immediately. */
  endSession(input: { access_token?: string | null; refresh_token?: string | null }): Promise<DbResponse<{ ok: boolean }>>;
  getUser(token: string): Promise<DbResponse<{ user: AuthUser | null }>>;
  admin: {
    createUser(input: {
      email: string;
      password: string;
      email_confirm?: boolean;
      user_metadata?: { full_name?: string };
    }): Promise<DbResponse<{ user: AuthUser | null }>>;
  };
};

export const auth: AuthApi = {
  async signUp({ email, password }) {
    const created = await createUserRecord(email, password);
    if ("error" in created) return { data: { user: null, session: null }, error: created.error };
    try {
      const db = await getDb();
      const session = await createSession(db, created.user);
      return { data: { user: created.user, session }, error: null };
    } catch (error) {
      return { data: { user: created.user, session: null }, error: { message: String(error) } };
    }
  },

  async signInWithPassword({ email, password }) {
    const user = await findUserByEmail(email);
    if (!user) {
      return { data: { user: null, session: null }, error: authError("Invalid login credentials", 400, "invalid_credentials") };
    }
    const ok = await verifyPassword(password, String(user.password_hash ?? ""));
    if (!ok) {
      return { data: { user: null, session: null }, error: authError("Invalid login credentials", 400, "invalid_credentials") };
    }
    const account: AuthUser = { id: String(user.id), email: String(user.email) };
    try {
      const db = await getDb();
      const session = await createSession(db, account);
      return { data: { user: account, session }, error: null };
    } catch (error) {
      return { data: { user: account, session: null }, error: { message: String(error) } };
    }
  },

  async refreshSession({ refresh_token }) {
    try {
      const db = await getDb();
      const row = await db
        .prepare(`select * from "auth_sessions" where "refresh_token" = ?`)
        .bind(refresh_token)
        .first<{ access_token: string; user_id: string; expires_at: string }>();
      if (!row) return { data: { session: null }, error: authError("Invalid refresh token", 400, "invalid_refresh_token") };
      const expired = Date.parse(String(row.expires_at)) + (REFRESH_TTL_SECONDS - ACCESS_TTL_SECONDS) * 1000 <= Date.now();
      const account = await db.prepare(`select "id","email" from "auth_users" where "id" = ?`).bind(row.user_id).first<{
        id: string;
        email: string;
      }>();
      if (expired || !account) return { data: { session: null }, error: authError("Invalid refresh token", 400, "invalid_refresh_token") };
      await db.prepare(`delete from "auth_sessions" where "refresh_token" = ?`).bind(refresh_token).run();
      const session = await createSession(db, { id: String(account.id), email: String(account.email) });
      return { data: { session }, error: null };
    } catch (error) {
      return { data: { session: null }, error: { message: String(error) } };
    }
  },

  async endSession({ access_token, refresh_token }) {
    const clauses: string[] = [];
    const values: string[] = [];
    if (access_token) {
      clauses.push(`"access_token" = ?`);
      values.push(access_token);
    }
    if (refresh_token) {
      clauses.push(`"refresh_token" = ?`);
      values.push(refresh_token);
    }
    if (!clauses.length) return { data: { ok: true }, error: null };
    try {
      const db = await getDb();
      await db.prepare(`delete from "auth_sessions" where ${clauses.join(" or ")}`).bind(...values).run();
      await cleanupExpiredSessions(db).catch(() => undefined);
      return { data: { ok: true }, error: null };
    } catch (error) {
      return { data: { ok: false }, error: { message: String(error) } };
    }
  },

  async getUser(token) {
    try {
      const db = await getDb();
      if (!token) return { data: { user: null }, error: authError("Invalid token", 401, "invalid_token") };
      const row = await db
        .prepare(
          `select s."expires_at" as expires_at, u."id" as id, u."email" as email
             from "auth_sessions" s join "auth_users" u on u."id" = s."user_id"
            where s."access_token" = ?`,
        )
        .bind(token)
        .first<{ expires_at: string; id: string; email: string }>();
      if (!row || Date.parse(String(row.expires_at)) <= Date.now()) {
        return { data: { user: null }, error: authError("Invalid token", 401, "invalid_token") };
      }
      return { data: { user: { id: String(row.id), email: String(row.email) } }, error: null };
    } catch (error) {
      return { data: { user: null }, error: { message: String(error) } };
    }
  },

  admin: {
    async createUser({ email, password, user_metadata }) {
      const created = await createUserRecord(email, password, user_metadata?.full_name);
      if ("error" in created) return { data: { user: null }, error: created.error };
      return { data: { user: created.user }, error: null };
    },
  },
};
