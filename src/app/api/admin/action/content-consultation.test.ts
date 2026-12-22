import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabase, type FakeSupabase } from "@/test/fake-supabase";

const mocks = vi.hoisted(() => ({ db: null as FakeSupabase | null }));

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => mocks.db,
  getUserFromCookies: () => Promise.resolve({ id: "admin-1", email: "admin@example.test", role: "admin" }),
  resolveUserSession: () => Promise.resolve({ user: { id: "admin-1", email: "admin@example.test", role: "admin" }, refreshedSession: null }),
}));
vi.mock("@/lib/admin-audit", () => ({
  captureAdminAuditContext: async () => null,
  writeAdminAuditLog: async () => undefined,
}));

import { POST } from "./route";

function action(name: string, payload: Record<string, unknown>) {
  return POST(new Request("http://localhost/api/admin/action", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: name, payload }),
  }));
}

describe("content and consultation admin actions", () => {
  beforeEach(() => {
    mocks.db = createFakeSupabase({
      lessons: [{ id: "lesson-1", langs: ["ar"] }],
      lesson_videos: [{ id: "video-1", lesson_id: "lesson-1", lang: "ar", bunny_video_id: "old-video" }],
    });
  });

  it("refuses a second upload for the same lesson and language", async () => {
    const response = await action("attachVideo", { lessonId: "lesson-1", lang: "ar", bunnyVideoId: "new-video" });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "الفيديو مرفوع مسبقاً لهذه اللغة" });
    expect(mocks.db?.upserts).toEqual([]);
  });

  it("replaces a language video only when asked explicitly", async () => {
    const response = await action("attachVideo", { lessonId: "lesson-1", lang: "ar", bunnyVideoId: "new-video", replace: true });
    expect(response.status).toBe(200);
    expect(mocks.db?.upserts).toContainEqual({
      table: "lesson_videos",
      value: expect.objectContaining({ lesson_id: "lesson-1", lang: "ar", bunny_video_id: "new-video" }),
    });
  });

  it("allows another language for an already uploaded lesson", async () => {
    const response = await action("attachVideo", { lessonId: "lesson-1", lang: "en", bunnyVideoId: "english-video" });
    expect(response.status).toBe(200);
    expect(mocks.db?.upserts.some((entry) => entry.table === "lesson_videos")).toBe(true);
  });

  it("does not delete a booked consultation slot", async () => {
    mocks.db = createFakeSupabase({ consultation_slots: [{ id: "slot-1", status: "booked" }] });
    const response = await action("deleteConsultationSlot", { id: "slot-1" });
    expect(response.status).toBe(409);
    expect(mocks.db?.writes.some(({ operation }) => operation === "delete")).toBe(false);
  });

  it("reopens the slot when a booking is cancelled", async () => {
    mocks.db = createFakeSupabase({
      consultation_bookings: [{ id: "booking-1", slot_id: "slot-1", status: "pending", coupon_code: null }],
      consultation_slots: [{ id: "slot-1", status: "booked" }],
    });
    const response = await action("setBookingStatus", { id: "booking-1", status: "cancelled", note: "no payment" });
    expect(response.status).toBe(200);
    const writes = mocks.db?.writes || [];
    expect(writes.some(({ table, operation, value }) => table === "consultation_bookings" && operation === "update" && (value as Record<string, unknown>).status === "cancelled")).toBe(true);
    expect(writes.some(({ table, operation, value }) => table === "consultation_slots" && operation === "update" && (value as Record<string, unknown>).status === "open")).toBe(true);
  });

  it("rejects an unknown booking status", async () => {
    const response = await action("setBookingStatus", { id: "booking-1", status: "archived" });
    expect(response.status).toBe(400);
  });

  it("rejects an unknown coupon status", async () => {
    const response = await action("setCouponStatus", { code: "SAVE", status: "draft" });
    expect(response.status).toBe(400);
  });
});
