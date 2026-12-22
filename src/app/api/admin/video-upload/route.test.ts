import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabase, type FakeSupabase } from "@/test/fake-supabase";

const mocks = vi.hoisted(() => ({
  db: null as FakeSupabase | null,
  user: { id: "admin-1", email: "admin@example.test", role: "admin" } as {
    id: string;
    email: string;
    role: "student" | "admin";
  } | null,
  put: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => mocks.db,
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));
vi.mock("@/lib/d1/env", () => ({
  getFiles: async () => ({ put: mocks.put, delete: mocks.delete }),
}));

import { POST } from "./route";

const MAX_BYTES = 100 * 1024 * 1024;

function dbFor(lessons: Record<string, unknown>[] = [{ id: "lesson-1" }], videos: Record<string, unknown>[] = []) {
  return createFakeSupabase({ lessons, lesson_videos: videos });
}

function upload(options: {
  lessonId?: string;
  lang?: string;
  replace?: boolean;
  contentType?: string;
  length?: number;
  body?: Uint8Array;
} = {}) {
  const query = new URLSearchParams();
  if (options.lessonId !== undefined) query.set("lessonId", options.lessonId);
  else query.set("lessonId", "lesson-1");
  if (options.lang) query.set("lang", options.lang);
  if (options.replace) query.set("replace", "true");
  const body = options.body ?? new Uint8Array(10);
  return POST(
    new Request(`http://localhost/api/admin/video-upload?${query.toString()}`, {
      method: "POST",
      headers: {
        "content-type": options.contentType ?? "video/mp4",
        "content-length": String(options.length ?? body.byteLength),
      },
      body: body as unknown as BodyInit,
    }),
  );
}

describe("POST /api/admin/video-upload", () => {
  beforeEach(() => {
    mocks.user = { id: "admin-1", email: "admin@example.test", role: "admin" };
    mocks.db = dbFor();
    mocks.put.mockReset().mockResolvedValue(undefined);
    mocks.delete.mockReset().mockResolvedValue(undefined);
  });

  it("rejects signed-out and non-admin requests", async () => {
    mocks.user = null;
    expect((await upload()).status).toBe(403);
    mocks.user = { id: "student-1", email: "student@example.test", role: "student" };
    expect((await upload()).status).toBe(403);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("requires a lesson id", async () => {
    const request = new Request("http://localhost/api/admin/video-upload", {
      method: "POST",
      headers: { "content-type": "video/mp4", "content-length": "10" },
      body: new Uint8Array(10),
    });
    expect((await POST(request)).status).toBe(400);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("rejects unsupported content types", async () => {
    expect((await upload({ contentType: "application/pdf" })).status).toBe(400);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("rejects files over the 100MB cap before storing", async () => {
    expect((await upload({ length: MAX_BYTES + 1 })).status).toBe(400);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing lesson", async () => {
    mocks.db = dbFor([]);
    expect((await upload()).status).toBe(404);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("returns 409 when the language already has a video and replace is false", async () => {
    mocks.db = dbFor([{ id: "lesson-1" }], [{ id: "lv-1", lesson_id: "lesson-1", lang: "ar", bunny_video_id: "file:old" }]);
    expect((await upload({ lang: "ar" })).status).toBe(409);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("stores the file in R2 and links a file reference for the lesson language", async () => {
    const response = await upload({ lang: "en" });
    expect(response.status).toBe(200);
    const body = await response.json() as { ok: boolean; ref: string };
    expect(body.ok).toBe(true);
    expect(body.ref).toMatch(/^file:lesson-videos\/lesson-1\/en-[0-9a-f-]+\.mp4$/);
    expect(mocks.put).toHaveBeenCalledTimes(1);
    const storedKey = mocks.put.mock.calls[0][0] as string;
    expect(storedKey).toMatch(/^lesson-videos\/lesson-1\/en-[0-9a-f-]+\.mp4$/);
    expect(mocks.db?.upserts).toContainEqual({
      table: "lesson_videos",
      value: expect.objectContaining({ lesson_id: "lesson-1", lang: "en", bunny_video_id: body.ref }),
    });
    expect(mocks.db?.writes).toContainEqual({
      table: "lessons",
      operation: "update",
      value: { langs: expect.any(Array) },
    });
  });

  it("defaults an unknown language to Arabic", async () => {
    const response = await upload({ lang: "fr" });
    expect(response.status).toBe(200);
    const body = await response.json() as { ref: string };
    expect(body.ref).toMatch(/^file:lesson-videos\/lesson-1\/ar-/);
  });

  it("replaces an existing language video when replace=true", async () => {
    mocks.db = dbFor([{ id: "lesson-1" }], [{ id: "lv-1", lesson_id: "lesson-1", lang: "ar", bunny_video_id: "file:old" }]);
    const response = await upload({ lang: "ar", replace: true });
    expect(response.status).toBe(200);
    expect(mocks.put).toHaveBeenCalledTimes(1);
  });
});
