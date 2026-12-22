import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  endSession: vi.fn(),
  cookieValues: new Map<string, string>(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => mocks.cookieValues.has(name) ? { value: mocks.cookieValues.get(name) as string } : undefined,
  }),
}));
vi.mock("@/lib/supabase", () => ({
  supabaseAdminAuth: () => ({ auth: { endSession: mocks.endSession } }),
}));

import { POST } from "./route";

describe("POST /api/auth/logout", () => {
  beforeEach(() => {
    mocks.cookieValues.clear();
    mocks.endSession.mockReset();
    mocks.endSession.mockResolvedValue({ data: { ok: true }, error: null });
  });

  it("deletes the session row for both cookies and clears them", async () => {
    mocks.cookieValues.set("sb-access-token", "access-token");
    mocks.cookieValues.set("sb-refresh-token", "refresh-token");

    const response = await POST();
    const cookieHeader = response.headers.get("set-cookie") || "";

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.endSession).toHaveBeenCalledWith({ access_token: "access-token", refresh_token: "refresh-token" });
    expect(cookieHeader).toContain("sb-access-token=;");
    expect(cookieHeader).toContain("sb-refresh-token=;");
    expect(cookieHeader).toMatch(/Max-Age=0/i);
  });

  it("deletes the session when only one cookie is present", async () => {
    mocks.cookieValues.set("sb-refresh-token", "refresh-token");

    const response = await POST();

    expect(response.status).toBe(200);
    expect(mocks.endSession).toHaveBeenCalledWith({ access_token: null, refresh_token: "refresh-token" });
  });

  it("does not touch the session store for a visitor with no cookies", async () => {
    const response = await POST();

    expect(response.status).toBe(200);
    expect(mocks.endSession).not.toHaveBeenCalled();
  });

  it("still clears the cookies when deleting the session fails", async () => {
    mocks.cookieValues.set("sb-access-token", "access-token");
    mocks.cookieValues.set("sb-refresh-token", "refresh-token");
    mocks.endSession.mockRejectedValue(new Error("D1 unavailable"));

    const response = await POST();
    const cookieHeader = response.headers.get("set-cookie") || "";

    expect(response.status).toBe(200);
    expect(cookieHeader).toContain("sb-access-token=;");
    expect(cookieHeader).toContain("sb-refresh-token=;");
  });
});
