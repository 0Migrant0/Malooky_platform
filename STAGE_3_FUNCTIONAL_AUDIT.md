# Stage 3 — Functional & Business Logic Audit (in progress)

Source: shared 8-stage roadmap (chat link) + `PROJECT_GRAPH.md` + `ARCHITECTURE_DISCOVERY_REPORT.md`. Discovery-only so far; no app source changed, no live DB/Stripe/Bunny calls, no e2e against live, no env changes.

## Overall plan (all 8 stages)

- Stage 1 — Project Graph & skills: DONE (graph, skills, AGENTS).
- Stage 2 — Architecture verification: DONE (12 routes, 30 admin actions, 21 tables/RLS, 4 clients, workflows, test/e2e inventory).
- **Stage 3 — Functional & business-logic audit (this stage): static + safe local checks only** — every page/form/workflow traced; `lint/typecheck/vitest` run; no live e2e yet. Deliverable: this report with Confirmed vs Broken vs Unverified-at-runtime lists.
- Stage 4 — Security & code-quality audit (authZ, validation, RLS, secrets, deps, architecture).
- Stage 5 — UI/UX & responsive/RTL/a11y audit (browser rendering).
- Stage 6 — Performance & SEO (bundle, queries, Core Web Vitals, metadata).
- Stage 7 — Consolidated fix plan (prioritized, dependency-ordered batches).
- Stage 8 — Implementation & verification (fix + regression + graph updates).

Skill selection for Stage 3: `project-graph` (index) + `diagnosing-bugs` (only if a repro is needed) + `tdd` (only to describe missing regression seams, not to add tests yet). No `semgrep/sarif/fp-check/variant/trailmark` (Stage 4), no `frontend-design/web-design-guidelines/agent-browser/webapp-testing` beyond reading (Stages 5–6), no `improve-codebase-architecture` (Stage 7).

## Safe checks run (2026-11-07, local only)

- `npm run lint` → exit 0, 0 errors, 10 warnings (unused `requestId` in donate+login, `any` in dash test + admin route, 4× `<img>` vs `next/image` in CourseCard/Dashboard/HomeContent/MyCourses, `useCallback` missing `goto` dep in LearnClient, unused `logApiError` import in api-error test). No failures.
- `npm run typecheck` (`tsc --noEmit`) → exit 0, clean.
- `npm test` (`vitest run`) → 25 files / 154 tests passed. No live DB (fake-supabase harness).
- NOT run: `test:e2e` (requires `BASE_URL` staging + live writes — needs explicit staging authorization), `next build`, any live Supabase/Stripe/Bunny calls.

## Functional trace results (static source)

### Confirmed working (code path complete)

- Auth: signup validation (email regex, 8–128 pw) → session-or-confirmation; login → role cookies; logout clears; refresh rotates with `safeNext`; me returns role; dash/learn/my guards redirect correctly.
- Course catalog: published-only reads; display-only column selects (test-locked); unpublished → 404.
- Learn: login + `levelUnlocked` + `lessonAccessible` enforced in page AND both APIs; ticket returns short-lived signed HLS; progress upserts + dedup + auto-advance; preview lessons playable without grant.
- Payments happy path: free course instant grant; paid course/package → Stripe session with metadata; webhook grants purchase rows idempotently; donations insert.
- Manual orders: proof ≤8MB → private bucket → pending → approve (link-first, temp-user create) / reject; orphan cleanup on insert fail.
- Consult intake API + DASH lifecycle new→contacted→closed (e2e asserts); site `/consult` intentionally WhatsApp-only.
- DASH CRUD: publish validation (title/slug + price-or-free + ≥1 level + ≥1 lesson); all 30 actions audit-logged (redacted, warning fallback); 30/30 e2e coverage gate.

### Broken / dead / disconnected (needs Stage 7 decision, NOT fixed here)

1. **Coupons never consumed** — `coupons` CRUD exists in DASH + table + RLS, but `POST /api/stripe/checkout` accepts no coupon field and applies no discount (`stripe_price_id`/price_data only). Checkout search: coupon hits only in admin/audit/dashboard/e2e, zero in checkout flow. Users cannot redeem coupons.
2. **`stripe_price_id` unwritable** — columns exist on `courses` + `packages` and checkout prefers them, but `upsertCourse`/`upsertPackage` payloads omit the field, so DASH can never set them; checkout always falls back to `price_data`. Dead column until admin UI or import sets it.
3. **Level pricing unenforced** — `levels.price_cents/is_free` exist and gate `levelUnlocked`, but checkout sells only course/package and `EnrollBox` sends only `courseId`; manual-order accepts `levelId` but UI never sends it. Level-level purchase path has no caller.
4. **`setVip` dead + VIP UI retired** — route guard returns 400 before switch; vip-kind course blocked; `/vip` redirects; homepage/DASH vip queries removed (test-locked). `vip_config` row + `ACTION_COPY.setVip` + `LocalizedVipPage.tsx` remain as dead surface.
5. **`playback_tickets` table + `playbackTicketSeconds` unused** — stateless signed URL is the mechanism; no readers/writers. Do not build on them (Stage 2 carryover, reconfirmed).
6. **Checkout has no rate limit** — login/signup/refresh/consult/manual/video-ticket limited; checkout none. Abuse/double-click risk (idempotency only at webhook upsert).
7. **`setConsultStatus` accepts arbitrary strings** — no allowlist; only UI sends contacted/closed but API would persist anything.
8. **Lint warnings (non-blocking)** — 10 warnings listed above; closest to functional: LearnClient `useCallback` missing `goto` dep (stale-closure risk on rapid navigation).
9. **Course checkout skips `is_published` check** — `POST /api/stripe/checkout{type:course}` looks up by `id` only (no `is_published` filter), unlike catalog/learn/video-ticket/progress which enforce published. A known draft-course ID could start a Stripe session or instant free-grant. Webhook also grants without rechecking published.
10. **Manual-order accepts unvalidated targets** — `POST /api/manual-order` inserts `course_id/package_id/level_id` as opaque strings (or null) with no existence/published/active lookup; review queue is the only gate. Typos or stale IDs become pending rows.
11. **Package `course_ids` shape unchecked at checkout/webhook** — checkout passes `packageId` through; webhook casts `pkg.course_ids as string[]` with no array-of-UUID validation. Malformed package rows break grants silently (empty `courseIds` → no access, still `received:true`).
12. **Donation webhook stores `amount_total` possibly 0** — `session.amount_total || 0` with no minimum recheck (checkout enforces ≥100, webhook does not). Zero-amount rows possible on edge events.
13. **EnrollBox manual flow is course-only** — UI sends only `courseId`; package/level manual paths exist in API but have no site caller, matching the level-pricing gap in item 3.
14. **Single-course homepage still renders a grid** — `singleCourse` only swaps title/sub in `LocalizedHomeContent.tsx`; layout stays `grid-3` with one card rather than a direct detail view. Cosmetic, not broken.
15. **Manual package orders never fan out** — `approveOrder` upserts a single `access` row from `o.course_id/o.level_id` only and ignores `package_id`; a package manual order grants an orphan null-course row instead of per-course rows (Stripe webhook fans out correctly). Package buyers via transfer stay locked until a manual grant.
16. **`revoke` without scope wipes a user** — `revoke` with only `userId` (no course/level) deletes ALL access rows for that user. UI always scopes, but the API permits mass-revoke in one call.
17. **`grant`/`approveOrder` source strings open-ended** — `source` persisted verbatim (grant comment lists manual/grant/free/vip; purchase/manual used elsewhere). No allowlist; reporting filters may miss typos.
18. **Admin password floor weaker than signup** — `createUser` accepts 6-char passwords (sliced to 72 for bcrypt) while public signup requires 8–128. Admin-created accounts can be weaker than self-serve ones.
19. **`upsertCourse` kind allowlist has an unreachable branch** — early guard rejects `kind==='vip'` before the switch, so the row builder's `["main","vip","consult"]` vip path is dead; `consult`-kind courses are savable but hidden everywhere (home filters `kind==='main'`). Dead kinds, no caller.
20. **DASH/my loads truncate at scale** — dash caps (500 profiles, 200 orders/consults/donations/testimonials/works, 2000 access, 5000 progress, 100 audit) with no pagination; my page maps level-grants to courses correctly. Large tenants silently see partial data; audit-log failure is tolerated via `auditLogsReady`.
21. **Learn page over-fetches then filters in memory** — `learn/[slug]` selects `*` for course + levels and ALL lessons (`select(*).order(sort)`) before filtering to the course in JS. Correct output, but cross-course rows are read on every learn hit; scale/perf gap (also `select(*)` ships full rows into the server pass before the client-safe `JSON.parse(JSON.stringify())` slice).
22. **Donate `requestId` state is dead** — incremented on every keystroke/click but never read; harmless re-renders, matches lint unused-state warning. Amount floors align (UI ≥$1, API ≥100¢).
23. **In-memory rate limiter has no cleanup or shared state** — `ratelimit.ts` Map grows per key, resets on restart, and does not share across replicas/edge instances. Fine for single-instance abuse friction; bypassable at scale (Stage 4/6 concern).
24. **Page failure UX is consistent** — `loadPageData` maps config vs load failures to `LocalizedPageFailure`; `requirePageQuery` fails closed on any required-query error. Course-detail keeps session load separate so logged-out browsing still renders; learn gates login first. Good.

### Unverified at runtime (needs staging/browser, NOT claimed here)

Live rendering of all 11 pages; login/signup/logout/refresh cookies in browser; learn ticket → HLS playback + watermark; progress persistence + cross-user isolation; Stripe test-mode checkout → webhook → access (course + package + donation) + failure/cancel paths; manual proof upload → approve/reject → access; consult API → DASH status; DASH 17-table load with real volumes; `manual-proofs` bucket; Bunny Token Auth + HLS AES-128; webhook registration; mail confirmation; RTL/LTR/Chinese layout; a11y/perf/SEO.

## Next

Stage 3 static deep-trace (2026-11-08): checkout/webhook/manual-order/consult/progress/video-ticket + `access.ts` + `EnrollBox.tsx` + `LocalizedHomeContent.tsx` + auth + admin-action + dash/my pages re-read; items 9–24 added from those passes.

Stage 3 still open: browser + staging e2e verification pending explicit authorization (staging `BASE_URL`, test accounts, Stripe test mode, Bunny access). Do not proceed to fixes (Stage 8) before Stages 4–7 audits and the consolidated plan.
