import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: { id: "admin-1", email: "admin@example.test", role: "admin" } as {
    id: string;
    email: string;
    role: "student" | "admin";
  } | null,
  get: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));
vi.mock("@/lib/d1/env", () => ({
  getFiles: async () => ({ get: mocks.get }),
}));

import { GET } from "./route";

function bodyStream() {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2]));
      controller.close();
    },
  });
}

async function get(path: string[]) {
  return GET(new Request("http://localhost/api/proofs/proofs/a.png"), {
    params: Promise.resolve({ path }),
  });
}

describe("GET /api/proofs", () => {
  beforeEach(() => {
    mocks.user = { id: "admin-1", email: "admin@example.test", role: "admin" };
    mocks.get.mockReset().mockResolvedValue({
      body: bodyStream(),
      httpMetadata: { contentType: "image/png" },
    });
  });

  it("rejects signed-out and non-admin requests", async () => {
    mocks.user = null;
    expect((await get(["proofs", "a.png"])).status).toBe(403);
    mocks.user = { id: "student-1", email: "student@example.test", role: "student" };
    expect((await get(["proofs", "a.png"])).status).toBe(403);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("serves the proof with its stored content type to an admin", async () => {
    const response = await get(["proofs", "a.png"]);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(mocks.get).toHaveBeenCalledWith("manual-proofs/proofs/a.png");
  });

  it("rejects traversal segments", async () => {
    expect((await get(["..", "secret.png"])).status).toBe(404);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("returns 404 when the proof is missing", async () => {
    mocks.get.mockResolvedValue(null);
    expect((await get(["proofs", "missing.png"])).status).toBe(404);
  });
});
