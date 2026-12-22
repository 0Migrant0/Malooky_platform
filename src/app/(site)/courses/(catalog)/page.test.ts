import { beforeEach, describe, expect, it, vi } from "vitest";
import LocalizedCourseCard from "@/components/LocalizedCourseCard";

const mocks = vi.hoisted(() => ({
  session: null as { id: string; email: string; role: "student" } | null,
  courses: [
    {
      id: "course-1", slug: "first", title_ar: "الأول", title_en: "First", subtitle_ar: null, subtitle_en: null,
      kind: "main", sort: 1, cover_url: null, is_new: false, is_published: true, relation: "sequential",
      price_cents: 1200, stripe_price_id: null, is_free: false, created_at: "",
    },
    {
      id: "course-2", slug: "second", title_ar: "الثاني", title_en: "Second", subtitle_ar: null, subtitle_en: null,
      kind: "main", sort: 2, cover_url: null, is_new: false, is_published: true, relation: "sequential",
      price_cents: 2400, stripe_price_id: null, is_free: false, created_at: "",
    },
  ],
  levels: [
    { id: "level-1", course_id: "course-1" },
    { id: "level-2", course_id: "course-2" },
  ],
  access: [] as Array<{ course_id: string | null; level_id: string | null; source: string }>,
  selections: [] as { table: string; columns: string }[],
  filters: [] as { table: string; column: string; value: unknown }[],
}));

vi.mock("@/lib/supabase", () => ({
  SupabaseConfigurationError: class SupabaseConfigurationError extends Error {},
  supabaseAdmin: () => ({
    from(table: string) {
      return {
        select(columns: string) {
          mocks.selections.push({ table, columns });
          const rows: unknown[] = table === "courses" ? mocks.courses
            : table === "levels" ? mocks.levels
            : table === "access" ? mocks.access
            : [];
          const query = {
            eq(column: string, value: unknown) {
              mocks.filters.push({ table, column, value });
              return query;
            },
            order() { return query; },
            then(resolve: (value: { data: unknown[]; error: null }) => unknown) {
              return Promise.resolve({ data: rows, error: null }).then(resolve);
            },
          };
          return query;
        },
      };
    },
  }),
  getUserFromCookies: async () => mocks.session,
}));

import CoursesPage from "./page";

type ElementLike = { type?: unknown; props?: Record<string, unknown> };

function collectProps(node: unknown, type: unknown, found: Record<string, unknown>[] = []) {
  if (Array.isArray(node)) {
    for (const child of node) collectProps(child, type, found);
    return found;
  }
  if (!node || typeof node !== "object") return found;
  const element = node as ElementLike;
  if (element.type === type && element.props) found.push(element.props);
  if (element.props?.children !== undefined) collectProps(element.props.children, type, found);
  return found;
}

describe("courses catalog enrollment state", () => {
  beforeEach(() => {
    mocks.session = null;
    mocks.access = [];
    mocks.selections = [];
    mocks.filters = [];
  });

  it("marks a signed-in user's owned course as enrolled", async () => {
    mocks.session = { id: "user-1", email: "student@example.test", role: "student" };
    mocks.access = [{ course_id: "course-1", level_id: null, source: "purchase" }];

    const element = await CoursesPage();
    const cards = collectProps(element, LocalizedCourseCard);

    expect(cards.map((card) => ({ id: (card.course as { id: string }).id, enrolled: card.enrolled }))).toEqual([
      { id: "course-1", enrolled: true },
      { id: "course-2", enrolled: false },
    ]);
    expect(mocks.selections).toContainEqual({ table: "access", columns: "course_id,level_id,source" });
    expect(mocks.filters).toContainEqual({ table: "access", column: "user_id", value: "user-1" });
  });

  it("keeps courses unenrolled for a signed-in user without a course access row", async () => {
    mocks.session = { id: "user-2", email: "other@example.test", role: "student" };
    mocks.access = [{ course_id: null, level_id: "level-2", source: "grant" }];

    const element = await CoursesPage();
    const cards = collectProps(element, LocalizedCourseCard);

    expect(cards.map((card) => card.enrolled)).toEqual([false, false]);
  });

  it("keeps guest courses unenrolled and does not query access", async () => {
    mocks.access = [{ course_id: "course-1", level_id: null, source: "purchase" }];

    const element = await CoursesPage();
    const cards = collectProps(element, LocalizedCourseCard);

    expect(cards.map((card) => card.enrolled)).toEqual([false, false]);
    expect(mocks.selections.some((selection) => selection.table === "access")).toBe(false);
  });
});
