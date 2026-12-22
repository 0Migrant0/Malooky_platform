import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabase, type FakeSupabase } from "@/test/fake-supabase";

const mocks = vi.hoisted(() => ({
  db: null as FakeSupabase | null,
  user: { id: "student-1", email: "student@example.test", role: "student" } as {
    id: string;
    email: string;
    role: "student" | "admin";
  } | null,
  get: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => mocks.db,
  getUserFromCookies: () => Promise.resolve(mocks.user),
}));
vi.mock("@/lib/d1/env", () => ({
  getFiles: async () => ({ get: mocks.get }),
}));

import { GET } from "./route";

const KEY = "lesson-videos/lesson-1/ar-1234.mp4";

function bodyStream() {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2, 3]));
      controller.close();
    },
  });
}

function dbFor(access: Record<string, unknown>[] = [], videoKey = KEY): FakeSupabase {
  return createFakeSupabase({
    lesson_videos: [{ id: "lv-1", lesson_id: "lesson-1", lang: "ar", bunny_video_id: `file:${videoKey}` }],
    lessons: [{ id: "lesson-1", level_id: "level-1", is_free_preview: false, langs: ["ar"] }],
    levels: [{ id: "level-1", course_id: "course-a", relation: "sequential", is_free: false, sort: 1 }],
    courses: [{ id: "course-a", is_published: true }],
    access,
    progress: [],
  });
}

async function get(segments: string[], init?: RequestInit, contextPath?: string[]) {
  const url = `http://localhost/api/video-file/${segments.join("/")}`;
  const request = new Request(url, init);
  const response = await GET(request, { params: Promise.resolve({ path: contextPath ?? segments }) });
  return response;
}

describe("GET /api/video-file", () => {
  beforeEach(() => {
    mocks.user = { id: "student-1", email: "student@example.test", role: "student" };
    mocks.db = dbFor([{ user_id: "student-1", course_id: "course-a", level_id: null, source: "purchase" }]);
    mocks.get.mockReset().mockResolvedValue({
      body: bodyStream(),
      size: 3,
      httpMetadata: { contentType: "video/mp4" },
    });
  });

  it("rejects signed-out requests", async () => {
    mocks.user = null;
    const response = await get(KEY.split("/"));
    expect(response.status).toBe(401);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("denies an enrolled-lesson file to a user without access", async () => {
    mocks.db = dbFor([]);
    const response = await get(KEY.split("/"));
    expect(response.status).toBe(403);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("streams the file with length to an entitled student", async () => {
    const response = await get(KEY.split("/"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("video/mp4");
    expect(response.headers.get("content-length")).toBe("3");
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(mocks.get).toHaveBeenCalledWith(KEY, undefined);
  });

  it("allows an admin without an access row", async () => {
    mocks.user = { id: "admin-1", email: "admin@example.test", role: "admin" };
    mocks.db = dbFor([]);
    const response = await get(KEY.split("/"));
    expect(response.status).toBe(200);
  });

  it("serves a byte range with a 206 response", async () => {
    const response = await get(KEY.split("/"), { headers: { range: "bytes=0-1" } });
    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 0-1/3");
    expect(response.headers.get("content-length")).toBe("2");
    expect(mocks.get).toHaveBeenCalledWith(KEY, { range: { offset: 0, length: 2 } });
  });

  it("returns 404 for an unknown file key", async () => {
    const response = await get(["lesson-videos", "lesson-1", "missing.mp4"]);
    expect(response.status).toBe(404);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("returns 404 for a path with a parent segment", async () => {
    const response = await get(["lesson-videos", "..", "secret.mp4"], undefined, ["lesson-videos", "..", "secret.mp4"]);
    expect(response.status).toBe(404);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("returns 404 when the stored object is missing", async () => {
    mocks.get.mockResolvedValue(null);
    const response = await get(KEY.split("/"));
    expect(response.status).toBe(404);
  });
});
