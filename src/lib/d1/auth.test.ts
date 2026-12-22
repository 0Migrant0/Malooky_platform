import { beforeEach, describe, expect, it, vi } from "vitest";

type Statement = { sql: string; params: unknown[] };

const mocks = vi.hoisted(() => ({
  statements: [] as Statement[],
  firstResults: [] as Array<Record<string, unknown> | null>,
  failOn: "" as string,
}));

function fakeDb() {
  return {
    prepare(sql: string) {
      const record: Statement = { sql, params: [] };
      const prepared = {
        bind(...params: unknown[]) {
          record.params = params;
          return prepared;
        },
        async first() {
          mocks.statements.push(record);
          return mocks.firstResults.shift() ?? null;
        },
        async all() {
          mocks.statements.push(record);
          return { results: [], success: true };
        },
        async run() {
          if (mocks.failOn && sql.includes(mocks.failOn)) throw new Error("D1 unavailable");
          mocks.statements.push(record);
          return { success: true };
        },
      };
      return prepared;
    },
    async batch() {
      return [];
    },
  };
}

vi.mock("./env", () => ({ getDb: async () => fakeDb() }));

import { auth, cleanupExpiredSessions } from "./auth";

const fourteenDaysSeconds = 14 * 24 * 60 * 60;
const oneHourSeconds = 60 * 60;

describe("session logout and cleanup", () => {
  beforeEach(() => {
    mocks.statements = [];
    mocks.firstResults = [];
    mocks.failOn = "";
  });

  it("deletes the session by access and refresh token", async () => {
    const result = await auth.endSession({ access_token: "access-1", refresh_token: "refresh-1" });

    expect(result).toEqual({ data: { ok: true }, error: null });
    const deleteStatement = mocks.statements[0];
    expect(deleteStatement.sql).toBe('delete from "auth_sessions" where "access_token" = ? or "refresh_token" = ?');
    expect(deleteStatement.params).toEqual(["access-1", "refresh-1"]);
    expect(mocks.statements.some((statement) => statement.sql === 'delete from "auth_sessions" where "expires_at" <= ?')).toBe(true);
  });

  it("deletes by refresh token only when the access cookie is gone", async () => {
    await auth.endSession({ access_token: null, refresh_token: "refresh-1" });

    expect(mocks.statements[0].sql).toBe('delete from "auth_sessions" where "refresh_token" = ?');
    expect(mocks.statements[0].params).toEqual(["refresh-1"]);
  });

  it("does nothing when no token is present", async () => {
    const result = await auth.endSession({ access_token: null, refresh_token: null });

    expect(result).toEqual({ data: { ok: true }, error: null });
    expect(mocks.statements).toEqual([]);
  });

  it("reports a database error without throwing", async () => {
    mocks.failOn = 'delete from "auth_sessions"';

    const result = await auth.endSession({ access_token: "access-1" });

    expect(result.data).toEqual({ ok: false });
    expect(result.error?.message).toContain("D1 unavailable");
  });

  it("deletes rows whose refresh lifetime is over (14 days after creation)", async () => {
    const before = Date.now();
    await cleanupExpiredSessions(fakeDb() as unknown as Parameters<typeof cleanupExpiredSessions>[0]);
    const after = Date.now();

    const statement = mocks.statements[0];
    expect(statement.sql).toBe('delete from "auth_sessions" where "expires_at" <= ?');
    const cutoff = Date.parse(String(statement.params[0]));
    const window = (fourteenDaysSeconds - oneHourSeconds) * 1000;
    expect(cutoff).toBeGreaterThanOrEqual(before - window);
    expect(cutoff).toBeLessThanOrEqual(after - window);
  });

  it("cleans up expired rows whenever a session is rotated on refresh", async () => {
    const futureAccess = new Date(Date.now() + oneHourSeconds * 1000).toISOString();
    mocks.firstResults = [
      { expires_at: futureAccess, user_id: "user-1" },
      { id: "user-1", email: "student@example.test" },
    ];

    const result = await auth.refreshSession({ refresh_token: "refresh-1" });

    expect(result.error).toBeNull();
    expect(result.data.session?.access_token).toBeTruthy();
    const sqls = mocks.statements.map((statement) => statement.sql);
    expect(sqls).toContain('delete from "auth_sessions" where "refresh_token" = ?');
    expect(sqls).toContain('delete from "auth_sessions" where "expires_at" <= ?');
  });
});
