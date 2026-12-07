# Stage 5 — UI/UX & Responsive/RTL/A11y Audit (static source only, no browser run)

Browser rendering NOT verified — no preview launched, no screenshots, no keyboard/screen-reader pass. Findings below are from source structure + lint signals only.

## Information architecture (11 pages traced)
Home (single/multi-course aware) → course detail (`EnrollBox` stripe/whatsapp) → learn (level/lesson player) → my courses → login/signup → dash (17 tables) → donate → consult (WhatsApp-only) → vip redirect. Guards: learn/my/dash redirect correctly; course-detail renders logged-out; consult/donate public. Flow is coherent.

## RTL / trilingual — well-structured
- `LangProvider` + `dict`/`uiCopy` + `localizedField` fallback chain (requested → en → ar) across ar/en/zh. `languages` declares `dir` per lang (ar rtl, en/zh ltr).
- Copy rows cover nav/forms/errors/statuses; API error localization via `localizeApiError` + per-context fallbacks. Good foundation.
- Unverified: actual `dir` attribute switching in the document, font rendering for Arabic calligraphy content, Chinese copy completeness, mixed-direction strings (prices, WhatsApp numbers), logical-property CSS (no browser check).

## Accessibility signals (static)
- Positive: `role="alert"` on form errors (EnrollBox, donate), `role="status"` on consult fallback, `<label>` on donate fields, `<details>/<summary>` FAQs (keyboard-free disclosure), semantic headings via `SectionHeading`.
- Risks: 4× raw `<img>` without `next/image` (CourseCard, Dashboard, HomeContent, MyCourses) — no automatic alt/size discipline beyond passed props; custom div-buttons (`div` with onClick in grids?) not fully traced; focus management on learn navigation untested; color-contrast of stone/ivory palette (`--muted #777071` on `#F7F5F4`) needs a measured contrast check; reduced-motion/watermark claims untested.
- Lint: `LocalizedLearnClient` exhaustive-deps warning (stale `goto`) is also a UX risk on rapid navigation.

## Responsive & performance-feel (static)
- Layouts use `grid grid-3` + `repeat(auto-fit, minmax(170px,1fr))` patterns — likely fluid, but no viewport testing done. Dash loads 17 tables at once with caps but no pagination/skeleton strategy traced beyond `LocalizedPageFailure`. Learn over-fetch (Stage 3 item 21) will feel slow on large catalogs.
- Images: remotePatterns allow bunny/supabase/google; raw `<img>` means no lazy-sizing/LCP optimization. No `loading="lazy"` traced on works/testimonial images.

## Trust & clarity copy
- Consistent promises: "دفعة واحدة — وصول دائم", "فيديوهات مشفّرة — لا يمكن تحميلها", watermark-per-viewer claims. Watermark enforcement is Bunny-dashboard-side (unverified); UI promises must not outrun delivery — flag for Stage 6/7 copy alignment.
- Donate `thanks=1` confirmation is client-query-only (no server verification) — fine for display, but not proof of payment; success copy should avoid implying verified receipt.

## Unverified (needs browser + devices)
Actual rendering ar/en/zh, mobile 360px → desktop, keyboard-only flows, screen-reader announcements, focus order in learn player, contrast ratios, LCP/CLS on course imagery, HLS player + watermark behavior, dark-mode (if any), print/sitemap/404 pages.
