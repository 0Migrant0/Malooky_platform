/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * عميل قاعدة بيانات على D1 بواجهة قريبة من PostgREST التي يستخدمها التطبيق:
 * from(table).select/insert/update/upsert/delete + eq/in/is/gt/match + order/limit/maybeSingle.
 * يحوّل أخطاء SQLite إلى رموز SQLSTATE حتى تبقى رسائل 4xx كما هي.
 */
import { getDb, type D1Like } from "./env";
import { tableMeta } from "./meta";
import type { AuthApi } from "./auth";
import type { StorageApi } from "./storage";

export type DbError = { message: string; code?: string; details?: string | null; status?: number };
export type DbResponse<T = any> = { data: T; error: DbError | null; count?: number | null };

type Filter = { col: string; kind: "eq" | "in" | "is" | "gt" | "match"; value: unknown };
type Mode = "select" | "insert" | "update" | "delete";

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

function ident(name: string): string {
  if (!IDENT.test(name)) throw new Error(`Invalid SQL identifier: ${name}`);
  return `"${name}"`;
}

function sqliteError(error: unknown): DbError {
  const message = error instanceof Error ? error.message : String(error);
  if (/UNIQUE constraint failed/i.test(message)) {
    return { code: "23505", message: `duplicate key value violates unique constraint (${message})` };
  }
  if (/FOREIGN KEY constraint failed/i.test(message)) {
    return { code: "23503", message: `violates foreign key constraint (${message})` };
  }
  if (/NOT NULL constraint failed/i.test(message)) {
    return { code: "23502", message: `violates not-null constraint (${message})` };
  }
  if (/CHECK constraint failed/i.test(message)) {
    return { code: "23514", message: `violates check constraint (${message})` };
  }
  return { message };
}

function toSql(table: string, column: string, value: unknown): unknown {
  const meta = tableMeta(table);
  if (value === undefined) return null;
  if (meta.bools?.includes(column) && typeof value === "boolean") return value ? 1 : 0;
  if (meta.json?.includes(column) && value !== null && typeof value !== "string") return JSON.stringify(value);
  if (value instanceof Date) return value.toISOString();
  return value;
}

function fromRow(table: string, row: Record<string, unknown>): Record<string, unknown> {
  const meta = tableMeta(table);
  const out: Record<string, unknown> = { ...row };
  for (const column of meta.bools ?? []) {
    if (column in out) out[column] = Number(out[column] ?? 0) !== 0;
  }
  for (const column of meta.json ?? []) {
    const value = out[column];
    if (typeof value === "string") {
      try {
        out[column] = JSON.parse(value);
      } catch {
        out[column] = null;
      }
    }
  }
  return out;
}

export class DbQuery implements PromiseLike<DbResponse<any>> {
  private mode: Mode = "select";
  private columns = "*";
  private returning = false;
  private payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
  private conflict: string[] | null = null;
  private filters: Filter[] = [];
  private orders: Array<{ col: string; ascending: boolean }> = [];
  private max: number | null = null;
  private shape: "many" | "maybe" | "one" = "many";
  private countOnly = false;
  private ignoreDuplicates = false;

  constructor(private readonly table: string) {}

  select(columns = "*", options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): this {
    if (this.mode === "select") {
      this.columns = columns;
      this.countOnly = options?.head === true;
    } else {
      this.returning = true;
    }
    return this;
  }

  insert(payload: Record<string, unknown> | Record<string, unknown>[]): this {
    this.mode = "insert";
    this.payload = payload;
    return this;
  }

  update(payload: Record<string, unknown>): this {
    this.mode = "update";
    this.payload = payload;
    return this;
  }

  upsert(
    payload: Record<string, unknown> | Record<string, unknown>[],
    options?: { onConflict?: string; ignoreDuplicates?: boolean },
  ): this {
    this.mode = "update";
    this.payload = payload;
    this.ignoreDuplicates = options?.ignoreDuplicates === true;
    this.conflict = options?.onConflict
      ? options.onConflict.split(",").map((part) => part.trim()).filter(Boolean)
      : tableMeta(this.table).pk;
    return this;
  }

  delete(): this {
    this.mode = "delete";
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ col: column, kind: "eq", value });
    return this;
  }

  in(column: string, values: unknown[]): this {
    this.filters.push({ col: column, kind: "in", value: values });
    return this;
  }

  is(column: string, value: null | boolean): this {
    this.filters.push({ col: column, kind: "is", value });
    return this;
  }

  gt(column: string, value: unknown): this {
    this.filters.push({ col: column, kind: "gt", value });
    return this;
  }

  match(values: Record<string, unknown>): this {
    this.filters.push({ col: "*", kind: "match", value: values });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.orders.push({ col: column, ascending: options?.ascending !== false });
    return this;
  }

  limit(count: number): this {
    this.max = Math.max(0, Math.trunc(count));
    return this;
  }

  maybeSingle(): PromiseLike<DbResponse<any>> {
    this.shape = "maybe";
    return this;
  }

  single(): PromiseLike<DbResponse<any>> {
    this.shape = "one";
    return this;
  }

  then<TResult1 = DbResponse<any>, TResult2 = never>(
    onfulfilled?: ((value: DbResponse<any>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private whereClause(params: unknown[]): string {
    const clauses: string[] = [];
    for (const filter of this.filters) {
      if (filter.kind === "match" && filter.value && typeof filter.value === "object") {
        for (const [key, value] of Object.entries(filter.value as Record<string, unknown>)) {
          clauses.push(`${ident(key)} = ?`);
          params.push(toSql(this.table, key, value));
        }
        continue;
      }
      if (filter.kind === "eq") {
        clauses.push(`${ident(filter.col)} = ?`);
        params.push(toSql(this.table, filter.col, filter.value));
      } else if (filter.kind === "is") {
        if (filter.value === null) clauses.push(`${ident(filter.col)} is null`);
        else {
          clauses.push(`${ident(filter.col)} = ?`);
          params.push(toSql(this.table, filter.col, filter.value));
        }
      } else if (filter.kind === "gt") {
        clauses.push(`${ident(filter.col)} > ?`);
        params.push(toSql(this.table, filter.col, filter.value));
      } else if (filter.kind === "in") {
        const list = Array.isArray(filter.value) ? filter.value : [];
        if (list.length === 0) {
          clauses.push("0 = 1");
        } else {
          clauses.push(`${ident(filter.col)} in (${list.map(() => "?").join(", ")})`);
          for (const value of list) params.push(toSql(this.table, filter.col, value));
        }
      }
    }
    return clauses.length ? ` where ${clauses.join(" and ")}` : "";
  }

  private orderClause(): string {
    if (!this.orders.length) return "";
    return ` order by ${this.orders
      .map((entry) => `${ident(entry.col)} ${entry.ascending ? "asc" : "desc"}`)
      .join(", ")}`;
  }

  private prepareInsertRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
    const meta = tableMeta(this.table);
    const now = new Date().toISOString();
    return rows.map((row) => {
      const next: Record<string, unknown> = { ...row };
      if (meta.pk.length === 1 && !(meta.pk[0] in next) && meta.pk[0] !== "id") {
        // مفاتيح مثل token/code تُولَّد في القاعدة أو تُمرَّر من الكود.
      } else if (meta.pk.length === 1 && meta.pk[0] === "id" && !next.id && this.table !== "admin_audit_logs") {
        next.id = crypto.randomUUID();
      }
      for (const column of meta.times ?? []) {
        if (!next[column]) next[column] = now;
      }
      return next;
    });
  }

  private async insertStatements(db: D1Like, rows: Record<string, unknown>[]): Promise<DbResponse<any>> {
    if (rows.length === 0) return { data: this.returning ? [] : null, error: null };
    const prepared = this.prepareInsertRows(rows);
    const columns = Array.from(new Set(prepared.flatMap((row) => Object.keys(row))));
    const chunks: string[] = [];
    const params: unknown[] = [];
    for (const row of prepared) {
      chunks.push(`(${columns.map(() => "?").join(", ")})`);
      for (const column of columns) params.push(toSql(this.table, column, row[column]));
    }
    const conflict = this.conflict?.length ? this.conflict : null;
    let sql: string;
    if (conflict) {
      const updates = this.ignoreDuplicates ? [] : columns.filter((column) => !conflict.includes(column));
      sql = `insert into ${ident(this.table)} (${columns.map(ident).join(", ")}) values ${chunks.join(", ")}
        on conflict (${conflict.map(ident).join(", ")}) do ${
          updates.length ? `update set ${updates.map((column) => `${ident(column)} = excluded.${ident(column)}`).join(", ")}` : "nothing"
        }`;
    } else {
      sql = `insert into ${ident(this.table)} (${columns.map(ident).join(", ")}) values ${chunks.join(", ")}`;
    }
    if (this.returning || this.shape !== "many") sql += " returning *";
    const result = await db.prepare(sql).bind(...params).all<Record<string, unknown>>();
    const data = (result.results ?? []).map((row) => fromRow(this.table, row));
    return { data: this.returning || this.shape !== "many" ? data : null, error: null };
  }

  private async execute(): Promise<DbResponse<any>> {
    try {
      const db = await getDb();
      if (this.mode === "insert" || (this.mode === "update" && this.conflict)) {
        const rows = Array.isArray(this.payload)
          ? this.payload
          : this.payload
            ? [this.payload]
            : [];
        return await this.insertStatements(db, rows as Record<string, unknown>[]);
      }
      if (this.mode === "update") return await this.runUpdate(db);
      if (this.mode === "delete") return await this.runDelete(db);
      return await this.runSelect(db);
    } catch (error) {
      return { data: null, error: sqliteError(error) };
    }
  }

  private settle(rows: Record<string, unknown>[], returning: boolean): DbResponse<any> {
    const data = rows.map((row) => fromRow(this.table, row));
    if (this.shape === "maybe") {
      if (data.length > 1) return { data: null, error: { message: "multiple rows returned for maybeSingle" } };
      return { data: data[0] ?? null, error: null };
    }
    if (this.shape === "one") {
      if (data.length !== 1) return { data: null, error: { message: "single row expected" } };
      return { data: data[0], error: null };
    }
    return { data: returning ? data : data, error: null };
  }

  private async runSelect(db: D1Like): Promise<DbResponse<any>> {
    const params: unknown[] = [];
    const where = this.whereClause(params);
    if (this.countOnly) {
      const counted = await db
        .prepare(`select count(*) as total from ${ident(this.table)}${where}`)
        .bind(...params)
        .first<{ total: number }>();
      return { data: null, error: null, count: Number(counted?.total ?? 0) };
    }
    const sql = `select ${this.columns} from ${ident(this.table)}${where}${this.orderClause()}${
      this.max === null ? "" : ` limit ${this.max}`
    }`;
    const result = await db.prepare(sql).bind(...params).all<Record<string, unknown>>();
    return this.settle(result.results ?? [], true);
  }

  private async runUpdate(db: D1Like): Promise<DbResponse<any>> {
    const payload = (this.payload ?? {}) as Record<string, unknown>;
    const columns = Object.keys(payload);
    if (!columns.length) return { data: null, error: { message: "empty update payload" } };
    const params: unknown[] = columns.map((column) => toSql(this.table, column, payload[column]));
    const where = this.whereClause(params);
    const sql = `update ${ident(this.table)} set ${columns
      .map((column) => `${ident(column)} = ?`)
      .join(", ")}${where}${this.returning ? " returning *" : ""}`;
    const prepared = db.prepare(sql).bind(...params);
    if (!this.returning) {
      await prepared.run();
      return { data: null, error: null };
    }
    const result = await prepared.all<Record<string, unknown>>();
    return this.settle(result.results ?? [], true);
  }

  private async runDelete(db: D1Like): Promise<DbResponse<any>> {
    const params: unknown[] = [];
    const where = this.whereClause(params);
    if (!where) return { data: null, error: { message: "refusing to delete without a filter" } };
    const sql = `delete from ${ident(this.table)}${where}${this.returning ? " returning *" : ""}`;
    const prepared = db.prepare(sql).bind(...params);
    if (!this.returning) {
      await prepared.run();
      return { data: null, error: null };
    }
    const result = await prepared.all<Record<string, unknown>>();
    return this.settle(result.results ?? [], true);
  }
}

/** دوال كوبونات SQL — بديل دوال plpgsql في supabase/schema.sql. */
async function runRpc(name: string, args: Record<string, unknown>): Promise<DbResponse<any>> {
  try {
    const db = await getDb();
    if (name === "coupon_quote" || name === "reserve_coupon") {
      const code = String(args.p_code ?? "").trim().toUpperCase();
      const listCents = Number(args.p_list_cents ?? 0);
      const coupon = await db.prepare(`select * from "coupons" where "code" = ?`).bind(code).first<Record<string, unknown>>();
      if (!coupon) return { data: { ok: false, reason: "invalid" }, error: null };
      const now = Date.now();
      const status = String(coupon.status ?? "active");
      if (status === "stopped") return { data: { ok: false, reason: "stopped" }, error: null };
      if (status === "paused") return { data: { ok: false, reason: "paused" }, error: null };
      if (coupon.starts_at && now < Date.parse(String(coupon.starts_at))) {
        return { data: { ok: false, reason: "not_started" }, error: null };
      }
      if (coupon.expires_at && now >= Date.parse(String(coupon.expires_at))) {
        return { data: { ok: false, reason: "expired" }, error: null };
      }
      const maxUses = coupon.max_uses == null ? null : Number(coupon.max_uses);
      const used = Number(coupon.used_count ?? 0);
      if (maxUses !== null && used >= maxUses) return { data: { ok: false, reason: "exhausted" }, error: null };
      const raw = coupon.discount_type === "percent"
        ? Math.floor((listCents * Number(coupon.percent_off ?? 0)) / 100)
        : Number(coupon.amount_off_cents ?? 0);
      const discount = Math.max(0, Math.min(raw, listCents));
      const outcome = { ok: true, code, discountCents: discount, totalCents: listCents - discount };
      if (name === "coupon_quote") return { data: outcome, error: null };

      const redemptionId = crypto.randomUUID();
      try {
        await db
          .prepare(
            `insert into "coupon_redemptions" ("id","code","user_id","order_kind","order_id","list_amount_cents","discount_cents","created_at")
             values (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            redemptionId,
            code,
            args.p_user_id == null ? null : String(args.p_user_id),
            String(args.p_kind ?? ""),
            String(args.p_order_id ?? ""),
            listCents,
            discount,
            new Date().toISOString(),
          )
          .run();
      } catch (error) {
        const mapped = sqliteError(error);
        if (mapped.code === "23505") return { data: { ok: false, reason: "duplicate" }, error: null };
        return { data: null, error: mapped };
      }
      await db.prepare(`update "coupons" set "used_count" = "used_count" + 1 where "code" = ?`).bind(code).run();
      return { data: outcome, error: null };
    }

    if (name === "release_coupon") {
      const code = String(args.p_code ?? "").trim().toUpperCase();
      const kind = String(args.p_kind ?? "");
      const orderId = String(args.p_order_id ?? "");
      const found = await db
        .prepare(
          `select "id" from "coupon_redemptions" where "code" = ? and "order_kind" = ? and "order_id" = ? and "status" = 'reserved'`,
        )
        .bind(code, kind, orderId)
        .all<{ id: string }>();
      const ids = (found.results ?? []).map((row) => row.id);
      if (ids.length) {
        await db
          .prepare(
            `update "coupon_redemptions" set "status" = 'released' where "code" = ? and "order_kind" = ? and "order_id" = ? and "status" = 'reserved'`,
          )
          .bind(code, kind, orderId)
          .run();
        await db
          .prepare(`update "coupons" set "used_count" = max(0, "used_count" - ?) where "code" = ?`)
          .bind(ids.length, code)
          .run();
      }
      return { data: null, error: null };
    }

    if (name === "apply_coupon") {
      await db
        .prepare(
          `update "coupon_redemptions" set "status" = 'applied' where "code" = ? and "order_kind" = ? and "order_id" = ? and "status" = 'reserved'`,
        )
        .bind(String(args.p_code ?? "").trim().toUpperCase(), String(args.p_kind ?? ""), String(args.p_order_id ?? ""))
        .run();
      return { data: null, error: null };
    }

    return { data: null, error: { message: `unknown rpc: ${name}` } };
  } catch (error) {
    return { data: null, error: sqliteError(error) };
  }
}

export type DbClient = {
  from(table: string): DbQuery;
  rpc(name: string, args?: Record<string, unknown>): PromiseLike<DbResponse<any>>;
  auth: AuthApi;
  storage: StorageApi;
};

export function createQuery(table: string): DbQuery {
  return new DbQuery(table);
}

export { runRpc };
