import { describe, expect, it } from "vitest";
import { lessonContentState, lessonsMissingLang, nextSort } from "./content-tree";
import type { Lesson } from "./types";

const lesson = (id: string, level_id: string, sort: number, patch: Partial<Lesson> = {}): Lesson => ({
  id, level_id, subsection: "exercises", title_ar: id, title_en: null, title_zh: null, kind: "video",
  sort, duration_seconds: null, bunny_video_id: null, drive_url: null, body_ar: null, body_en: null, body_zh: null,
  is_free_preview: false, langs: null, ...patch,
});

describe("lessonContentState", () => {
  it("treats a video lesson with no upload as upcoming", () => {
    expect(lessonContentState({ kind: "video" }, [])).toEqual({ upcoming: true, hasAr: false, hasEn: false, hasZh: false });
  });

  it("publishes a lesson once either language video exists", () => {
    expect(lessonContentState({ kind: "video" }, [{ lesson_id: "l1", lang: "en" }]))
      .toEqual({ upcoming: false, hasAr: false, hasEn: true, hasZh: false });
  });

  it("publishes a lesson once a Chinese video exists", () => {
    expect(lessonContentState({ kind: "video" }, [{ lesson_id: "l1", lang: "zh" }]))
      .toEqual({ upcoming: false, hasAr: false, hasEn: false, hasZh: true });
  });

  it("keeps text and drive lessons available without a video", () => {
    expect(lessonContentState({ kind: "text" }, []).upcoming).toBe(false);
    expect(lessonContentState({ kind: "drive" }, []).upcoming).toBe(false);
  });
});

describe("lessonsMissingLang", () => {
  it("lists only video lessons without that language", () => {
    const lessons = [lesson("a", "l1", 1), lesson("b", "l1", 2), lesson("t", "l1", 3, { kind: "text" })];
    expect(lessonsMissingLang(lessons, [{ lesson_id: "a", lang: "ar" }], "ar").map((item) => item.id)).toEqual(["b"]);
    expect(lessonsMissingLang(lessons, [{ lesson_id: "a", lang: "ar" }], "en").map((item) => item.id)).toEqual(["a", "b"]);
  });
});

describe("nextSort", () => {
  it("returns one past the highest sort", () => {
    expect(nextSort([{ sort: 1 }, { sort: 7 }])).toBe(8);
    expect(nextSort([])).toBe(1);
  });
});
