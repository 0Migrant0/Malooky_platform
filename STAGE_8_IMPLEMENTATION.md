# Stage 8 — Implementation & Verification (done, code-only, no live calls)

Implemented Stage 7 Batches A–B (safe parts). No migrations, no live DB/Stripe/Bunny writes, no e2e/build against live.

## Changes (app source)
- `api/stripe/checkout`: course lookup now requires `is_published`; added 20/min/IP rate limit (was none).
- `api/stripe/webhook`: course grant re-checks `is_published`; unpublished → 404, no grant.
- `api/manual-order`: rejects target-less orders (needs course/package/level).
- `api/video-ticket`: unconfigured-Bunny 503 is now generic (no env-var names leaked).
- `api/admin/action`: `revoke` requires user + course/level scope; `setConsultStatus` allowlisted (new/contacted/closed); `grant` source normalized to manual/grant/free/purchase; `createUser` floor 8 chars (was 6); `approveOrder` fans package orders out to per-course access rows like the webhook.

## Tests (all mocked, no live)
- Updated fixtures: checkout published/draft courses; webhook published course; manual-order form carries courseId.
- New: unpublished-checkout 404, webhook-unpublished 404, target-less manual 400, unscoped-revoke 400, arbitrary-status 400, short-password 400.
- Results: `typecheck` clean; `vitest` 25 files / 160 passed (was 154); `lint` 0 errors, 10 warnings (unchanged count).

## Batch C/D follow-up (2026-11-08, behavior-preserving cleanup)
- Removed write-only `requestId` state from login + donate pages (extra re-renders only, never read).
- Removed unused `videoSecurity.playbackTicketSeconds` (no readers; stateless signed URL is the mechanism).
- Removed unused `logApiError` import in `api-error.test.ts`.
- Verified: typecheck clean, vitest 160/160, lint 0 errors, warnings 10 → 7 (remaining: 2× `any`, 4× `<img>`, 1× exhaustive-deps).

## Deliberately NOT done (needs product call or live auth)
Batch C dead surface (coupons, `stripe_price_id`, VIP remnants, `consult`-kind, playback tables, unused `zod`); learn/dash query narrowing + pagination; image/metadata/SEO work; logout server-revocation; RLS/bucket/Bunny-dashboard verification; `test:e2e`/`build`/browser passes.
