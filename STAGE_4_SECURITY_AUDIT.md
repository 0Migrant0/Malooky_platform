# Stage 4 — Security & Code-Quality Audit (static source, no live calls)

## Auth & session — mostly solid
- Cookies `sb-access-token`/`sb-refresh-token`: httpOnly, `sameSite:lax`, `secure` in prod, 14d maxAge, path `/`. Good baseline.
- `safeNext` in refresh route blocks open redirect (leading `/` only, rejects `//` and `://`). `site-origin` strict: origin only, rejects path/query/credentials. Good.
- Login lowercases/trims email; role re-read from `profiles` (defaults student). Signup regex + 8–128 pw + 201 confirmation-required vs session. Good.
- Gaps: logout clears cookies only, never revokes the Supabase session server-side — access token stays valid until expiry. Low-medium: JWTs are short-lived, but a stolen token survives "logout".
- `withSession` (admin route) refreshes expired access tokens and re-saves cookies — good UX, but means a compromised refresh token keeps working until rotation.

## Authorization — app-level, RLS bypassed by design
- All server reads/writes use `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_*`), so Postgres RLS is bypassed; every gate is application code (`me.role`, `levelUnlocked`, `lessonAccessible`, publish checks). Correct only if no service key ever reaches the client — verified: no `NEXT_PUBLIC` service key, no client import of `supabaseAdmin` found in the traced components.
- Consequence: RLS policies are defense-in-depth at best; a service-key leak = full DB. Must confirm live that RLS is at least deny-by-default for anon (unverified — needs dashboard check, no live calls made).
- Admin route checks `me.role !== admin` before parsing action — good order. Early `setVip`/vip-kind blocks are dead code but fail closed.

## Input validation — good on edges, loose in admin
- Checkout/manual/consult/progress/video-ticket: JSON shape guards, length caps (whatsapp 40, name 120, email 160, message 2000), 8MB proof cap, extension sanitized, randomized private-bucket path, orphan cleanup. Good.
- Loose: `setConsultStatus` arbitrary strings; `grant`/`approveOrder` `source` free-form; `package.course_ids` cast without array validation; manual-order IDs opaque (Stage 3 items 7, 10, 11, 17). `consult` email not format-validated (any non-empty ≤160 stored).
- `createUser` 6-char floor vs signup 8 — weaker admin-created passwords (Stage 3 item 18).

## Abuse & DoS
- Rate limits: login 10/min, signup 5, refresh 20, consult 5, manual 6, video-ticket 60/user+IP. Checkout has NONE (Stage 3 item 6).
- Limiter is an in-memory Map: no expiry sweep (memory growth), resets on restart/deploy, per-instance only — multi-replica/edge bypass. Fine for friction, not a real DoS barrier.

## Secrets & error hygiene — strong
- Server-only: `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY/WEBHOOK_SECRET`, `BUNNY_*`. Public: `NEXT_PUBLIC_SUPABASE_URL/ANON_KEY/SITE_URL/CURRENCY/TRAINER_WHATSAPP`. No secret values in source/docs/chat.
- `api-error.ts`: allowlisted public messages, SQLSTATE→4xx mapping, route+classification-only logs, `apiRoute` wrapper. Excellent — no stack/DB text leaks.
- One leak: video-ticket 503 names env vars (`BUNNY_LIBRARY_ID, BUNNY_STREAM_KEY, BUNNY_TOKEN_AUTH_KEY`) to the client. Low severity, should be generic.
- Audit: before/after snapshots (limit 30), redaction regex covers password/token/secret/email/phone/whatsapp/proof/join_url/instructions/full_name/student_name; write-failure degrades to `auditWarning` instead of failing the action. Good.

## Platform headers & deps
- `next.config.ts`: `X-Frame-Options SAMEORIGIN`, `nosniff`, strict referrer, restrictive permissions-policy. Missing: CSP, HSTS (platform may add), `__Host-` cookie prefix. No middleware — auth enforced per route/page consistently.
- Deps (package.json): Next 15, React 19, Supabase 2.47, Stripe 17/4.8, zod 3.24 (no insecure-flagrant majors pinned by eye; no `npm audit` run — network, out of scope for static stage). `zod` appears unused in traced files — dead dep candidate (verify with a full import search before removing).

## Code-quality notes
- `attachVideo`/`createVideo`/`uploadVideo`/`deleteVideo`: DB link path exists; direct upload helpers exist in `lib/bunny.ts` but no admin upload route traced — dead or dashboard-manual flow. Do not build on them without tracing callers.
- `zod` unused?, `playbackTicketSeconds`/`playback_tickets` unused, `setVip`/vip-kind dead, `stripe_price_id` unwritable, coupons dead (Stage 3). Dead surface = audit burden; remove or wire in Stage 7/8.

## Unverified (needs live/dashboard, NOT run)
RLS effective policies, bucket `manual-proofs` privacy/policy, Bunny Token-Auth + AES-128 flags, Stripe webhook registration/secret rotation, Supabase Auth email-confirmation template, session lifetime/revocation behavior, multi-instance rate-limit behavior.
