# Architecture Discovery Report — Stage 2 (static source only, no runtime)

Date: 2026-11-07. Scope: targeted verification of the Stage 1 graph. No app source changed; no DB queries; no external calls; no installs; no tests/builds run.

## 1. Route inventory

### Pages (11, glob `src/app/**/page.tsx`)

- `/` Server public → `LocalizedHomePage/HomeContent/HomeHero`; reads published courses + levels + approved testimonials/works + faqs + top students.
- `/courses` Server public → `LocalizedCourseCard/PageSection`; `kind=main` published only.
- `/courses/[slug]` Server public + `EnrollBox` client island; display-only column selects (private fields excluded, test-locked); `loggedIn` from cookies.
- `/learn/[slug]?level=&lesson=` Server gate + `LocalizedLearnClient` (`SecurePlayer`, `WatermarkOverlay`, subsection sidebar, prev/next + next-level CTA, 600ms auto-advance); login + `levelUnlocked` gates.
- `/my` Server login → `LocalizedMyCourses` + `ProgressRing`; level-grant → course mapping.
- `/dash` Server admin → `LocalizedDashboard` 10 tabs: overview/courses/students/orders/packages/payments/content/consults/donations/audit; serial `actionQueue`; `router.refresh()` after each action; stats from 17-table load.
- `/login` Client → `POST /api/auth/login`, role redirect.
- `/signup` Client `SignupForm` → `POST /api/auth/signup`, confirmation-required branch.
- `/consult` Client WhatsApp deep-link only (`buildTrainerWhatsAppUrl`, E164 else setup message); no form, no `/api/consult` call.
- `/donate` Client → `POST /api/stripe/checkout{donation}` → Stripe URL; `?thanks=1` success.
- `/vip` Server `redirect("/consult")`; `LocalizedVipPage.tsx` unmounted legacy.
- Boundary: `(site)/error.tsx` only; no `loading.tsx`/`not-found.tsx`; no `middleware.ts`/`proxy.ts`; no Server Actions in `src/`.

### API (12, glob `src/app/**/route.ts`)

`POST /api/auth/signup` (public, 5/min, anon signUp) · `POST /api/auth/login` (public, 10/min, adminAuth signIn + profile role, httpOnly cookies) · `POST /api/auth/logout` (clear cookies) · `GET /api/auth/refresh` (safeNext guard, 20/min, rotate-or-login 302) · `GET /api/me` (optional session) · `POST /api/progress` (login + `lessonAccessible`, upsert) · `POST /api/video-ticket` (login + 60/min + bunnyConfigured, entitlement + `lesson_videos`→legacy fallback → 4h signed embed) · `POST /api/consult` (public, 5/min, insert only) · `POST /api/manual-order` (optional session, 6/min, private-bucket upload + pending insert, orphan cleanup) · `POST /api/stripe/checkout` (donation public / course+package login, no rate limit, free-instant grant, Stripe session) · `POST /api/stripe/webhook` (signature-only, single event, idempotent upserts) · `POST /api/admin/action` (admin only, 30 cases, audit-logged). All wrapped in `apiRoute` sanitized errors; session routes in `withSession`.

### Admin actions (30/30, `e2e/run.js COVERED_ACTIONS` matches declared cases)

createUser / setRole / grant / revoke / upsertCourse / setCoursePublished / deleteCourse(409-blocked) / upsertLevel / deleteLevel(cascade) / upsertLesson / deleteLesson(cascade) / attachVideo / approveOrder (link-or-create user + grant) / rejectOrder / upsertPackage / deletePackage / upsertCoupon / deleteCoupon / togglePaymentMethod / savePaymentInstructions / upsertTestimonial / deleteTestimonial / upsertTopStudent / deleteTopStudent / upsertWork / deleteWork / upsertFaq / deleteFaq / setConsultStatus / setVip(400-blocked guard before switch). Destructive: revoke, deleteLevel/Lesson, deletePackage/Coupon/Testimonial/Top/Work/Faq. All successes audit-logged (redacted, `auditWarning` fallback).

## 2. Data inventory (21 tables)

profiles / courses / levels / lessons / lesson_videos / progress / access / packages / coupons / manual_orders / payment_methods / testimonials / top_students / student_works / faqs / consult_requests / donations / vip_config / site_settings / playback_tickets (unused) / admin_audit_logs. Base migration ≡ `schema.sql`; audit migration adds only audit table. Seed preserves operator values, no demo content. RLS: published/active/approved public reads; owner-only progress; owner-or-admin access/orders; admin-only consults/donations/audit; deny-all coupons/tickets direct select; no anon writes. `handle_new_user` trigger + `is_admin()` helper. `supabaseBrowser` 0 callers; components 0 Supabase imports; service-role never in browser bundle by construction.

## 3. Workflow evidence

- Sequential vs unrelated unlock in `src/lib/access.ts` + `access.test.ts` (100% boundary, empty-prev false, course-scoping).
- Video: entitlement → per-lang `lesson_videos` → legacy fallback → `bunny.buildPlayback` 4h HLS; `playback_tickets` table + `playbackTicketSeconds` unused.
- Progress: `markDone` dedup + upsert + auto-advance; recompute via `levelProgress/courseProgress`.
- Stripe: free-instant vs session vs webhook grant; package expansion; idempotent upserts; no refunds.
- Manual: 8MB proof → `manual-proofs/proofs/*` → pending → approve (link-first, temp user) / reject.
- Consult: API + DASH lifecycle new→contacted→closed; public form retired → WhatsApp.
- Retired: VIP live flow (`setVip`/vip-course 400, no homepage/DASH vip queries, no `/vip` links — all test-locked in `product-surfaces.test.ts`).

## 4. Integration requirements (names only)

Supabase URL/anon/service-role; Bunny library/stream/token keys; Stripe secret/webhook secret; site origin (validated origin-only); currency (default USD); trainer WhatsApp (E164 digits). Code needs: Bunny Token Auth + HLS AES-128 flags; Stripe webhook on `/api/stripe/webhook` event `checkout.session.completed`; private `manual-proofs` bucket. Zod installed but unused — validation is manual.

## 5. Test architecture

25 Vitest files (10 route + 12 lib + 3 page) on `fake-supabase` in-memory harness, node env; `product-surfaces.test.ts` locks retired surfaces; e2e `run.js` static 30/30 coverage gate + suites auth(9 checks: cookies/TTL/me/403/dash/tampered-refresh/rotation/evil-redirect/refresh-302) / content(25+: draft→edit→dup-409→publish-gate→level→lesson→attach→publish→edit→unpublish→deletes→course-blocked→coupon→package→payments→teasers→FAQ→VIP-guards) / people(15+: create→dup-409→login→403→promote/demote→grant/revoke→approve/reject→consult lifecycle→audit actor coverage) + `teardown()`; exit 0/1/2.

## 6. Stage 1 unknowns — resolution

1. Live drift → still runtime-only. 2. `playback_tickets` → DDL-only, zero code refs → Planned/unused. 3. Consult form → retired by design (WhatsApp). 4. Refresh → verified (safeNext+rotate). 5. Dashboard → verified structure. 6. Learn client → verified. 7. DASH hotspot → exact 17-query list. 8. Limiter → per-process Map; checkout unprotected. 9. Stripe webhook → code verified, registration runtime. 10. Bucket → code verified, existence runtime. 11. Bunny flags → code verified, dashboard runtime.

## 7. Runtime-only checklist for later stages

Staging: compare live schema/history; list `manual-proofs` bucket+policy; confirm Bunny HLS AES-128 + Token Auth + origins; register/check Stripe webhook; run `lint/typecheck/test/build`; run e2e vs staging `BASE_URL`; visual RTL/LTR QA; multi-instance limiter behavior; mail confirmation flow.
