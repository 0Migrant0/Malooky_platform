# Stage 7 — Consolidated Fix Plan (dependency-ordered, smallest safe batches)

Scope: code-only, no migrations, no live writes, no e2e/build against live. Each batch ends with `typecheck + lint + vitest`.

## Batch A — access & money correctness (do first)
A1. Course checkout: add `.eq("is_published", true)` to the course lookup; webhook: re-check published before granting (or reject drafts). Tests: unpublished course → 404/no session; free draft → no grant.
A2. Manual package fan-out: `approveOrder` — when `package_id` set (and no direct course/level), resolve package `course_ids`/`all_courses` like the webhook and grant per-course rows; keep single-row path for course/level orders. Tests: package order → N access rows; course order unchanged.
A3. Manual-order minimal validation: require ≥1 of course/package/level; trim/cap already present. Tests: empty target → 400.
A4. Checkout rate limit: `checkout:${ip}` (+ userId when authed), ~10/min. Tests: burst → 429, no shape change.

## Batch B — admin safety rails
B1. `revoke` requires scope: reject `userId`-only deletes (400) unless explicit `all:true` flag the UI never sends. Tests: scoped revoke ok; unscoped → 400, zero deletes.
B2. Allowlist `setConsultStatus` to contacted/closed (+ current new passthrough?) and `grant`/`approveOrder` source to known set (free/purchase/manual/grant). Tests: arbitrary strings → 400.
B3. `createUser` password floor 8 (match signup). Tests: 6-char → 400.
B4. Generic Bunny 503 message (drop env-var names from client response; keep server log). Tests: unconfigured → generic 503.

## Batch C — dead-surface removal or wiring (decide, don't half-keep)
C1. Coupons: either wire into checkout (price_data discount / Stripe coupon) + e2e, or remove DASH tab + table reads. Recommended: remove until a real coupon design exists — dead admin UI invites confusion.
C2. `stripe_price_id`: either expose in `upsertCourse/upsertPackage` or delete columns/reads. Recommended: expose only if Stripe-price workflow is wanted; else drop reads and rely on `price_cents`.
C3. VIP remnants: delete `setVip` case context/target, `vip_config` reads, unmounted page, action copy — or spec VIP properly. Recommended: delete.
C4. `playback_tickets` + `playbackTicketSeconds`, unused `zod` (verify), `requestId` dead state, `setVip` copy: remove after import search.
C5. `consult`-kind courses: either support or reject at `upsertCourse`. Recommended: reject (home hides them).

## Batch D — perf & SEO hygiene (no behavior change)
D1. Narrow `select("*")` on catalog/learn/my/dash hot paths to needed columns.
D2. Learn: scope lessons query by course level IDs server-side (already filtered post-read — push the filter into the query).
D3. Metadata: titles + descriptions per page, hreflang ar/en/zh, OG basics, sitemap/robots. Copy-only + config.
D4. Images: migrate 4 raw `<img>` to `next/image` with sizes, or add width/height + lazy. Fixes 4 lint warnings too.

## Batch E — hardening follow-ups (after A–D, needs dashboard/live)
E1. Logout server revocation + refresh-token rotation review (live behavior).
E2. RLS deny-by-default verification for anon; bucket policy check.
E3. Bunny Token-Auth + AES-128 flags; webhook secret rotation drill.
E4. Real pagination/counts on dash; learn/dash query latency measurement.

## Regression gates per batch
`npm run typecheck`, `npm run lint` (warnings must not grow), `npm test` (add route tests for A1–A4/B1–B4 edge cases). No `test:e2e`, no `build`, no live calls without separate staging authorization.

## Stage 8 note
User asked for "all stages": implement Batches A–B + safe parts of D first (behavior-preserving, test-covered). C needs a product decision per item (wire vs delete) — default to delete-with-tests only where removal is pure (dead code/config), and leave schema-affecting drops for a migration-authorized follow-up.
