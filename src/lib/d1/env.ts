import { SCHEMA_STATEMENTS, SEED_STATEMENTS } from "./schema";
import { ensureDemoData } from "./demo";

/** الحد الأدنى من واجهة D1 التي نستخدمها (يتفادى الاعتماد على حِزم أنواع Cloudflare). */
export type D1Result<T> = { results?: T[]; success?: boolean };
export type D1Prepared = {
  bind(...values: unknown[]): D1Prepared;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<unknown>>;
};
export type D1Like = {
  prepare(sql: string): D1Prepared;
  batch(statements: D1Prepared[]): Promise<D1Result<unknown>[]>;
};

export type R2ObjectLike = {
  body: ReadableStream;
  size?: number;
  httpMetadata?: { contentType?: string };
};
export type R2Like = {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  get(key: string, options?: { range?: { offset: number; length?: number } }): Promise<R2ObjectLike | null>;
  delete(key: string): Promise<void>;
};

export type Bindings = { DB?: D1Like; FILES?: R2Like; ADMIN_EMAIL?: string; ADMIN_PASSWORD?: string };

/** خطأ إعداد بنفس اسم خطأ Supabase القديم حتى تُعرض صفحات «غير مهيأ» كما هي. */
export class DbConfigurationError extends Error {
  constructor() {
    super("D1 binding is not available");
    this.name = "SupabaseConfigurationError";
  }
}

let cachedBindings: Promise<Bindings> | null = null;
let schemaReady: Promise<void> | null = null;

async function readBindings(): Promise<Bindings> {
  try {
    const mod = await import("@opennextjs/cloudflare");
    const context = await mod.getCloudflareContext({ async: true });
    const env = (context?.env ?? {}) as Bindings;
    if (!env.DB) throw new DbConfigurationError();
    return env;
  } catch (error) {
    if (error instanceof DbConfigurationError) throw error;
    throw new DbConfigurationError();
  }
}

export function getBindings(): Promise<Bindings> {
  if (!cachedBindings) {
    cachedBindings = readBindings().catch((error: unknown) => {
      cachedBindings = null;
      throw error;
    });
  }
  return cachedBindings;
}

/** أعمدة المحتوى الصيني التي أُضيفت بعد إنشاء الجداول الأصلية. */
const ZH_COLUMNS: Record<string, string[]> = {
  courses: ["title_zh", "subtitle_zh"],
  levels: ["title_zh", "description_zh"],
  lessons: ["title_zh", "body_zh"],
};

async function ensureZhColumns(db: D1Like): Promise<void> {
  for (const [table, columns] of Object.entries(ZH_COLUMNS)) {
    const readColumns = async () =>
      ((await db.prepare(`select name from pragma_table_info('${table}')`).all<{ name: string }>()).results ?? []).map((row) => row.name);
    for (const column of columns) {
      if ((await readColumns()).includes(column)) continue;
      try {
        await db.prepare(`alter table "${table}" add column "${column}" text`).run();
      } catch (error) {
        // نسخة Worker أخرى قد تضيف العمود في اللحظة نفسها.
        if (!(await readColumns()).includes(column)) throw error;
      }
    }
  }
}

/** ينشئ الجداول والقيم الافتراضية مرة واحدة لكل نسخة من الـ Worker. */
async function createSchema(db: D1Like): Promise<void> {
  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));
  await ensureZhColumns(db);
  await db.batch(SEED_STATEMENTS.map((sql) => db.prepare(sql)));
  await ensureDemoData(db);
}

export async function getDb(): Promise<D1Like> {
  const { DB } = await getBindings();
  if (!DB) throw new DbConfigurationError();
  if (!schemaReady) {
    schemaReady = createSchema(DB).catch((error: unknown) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
  return DB;
}

export async function getFiles(): Promise<R2Like> {
  const { FILES } = await getBindings();
  if (!FILES) throw new DbConfigurationError();
  return FILES;
}
