# Project Graph

> Source-verified navigation map. This document is not a substitute for inspecting affected source files. Never store secrets or patient data here.

## 1. Project identity and verification

- **Project:** Malooky — Arabic calligraffiti learning platform (`package.json` name `malooky`, `README.md`)
- **Stack (Verified in source):** Next.js 16 App Router (`package.json` `next@^16.5.1`, `src/app/layout.tsx`, `src/app/(site)/layout.tsx`, `next.config.ts`) + React 19 (`react@^19.0.0`) + TypeScript strict (`tsconfig.json` `strict:true`, `jsx:preserve`, path `@/*`) + Supabase Postgres/Auth/Storage (`@supabase/supabase-js@^2.47.10`, `src/lib/supabase.ts`) + Stripe Checkout/Webhook (`stripe@^17.4.0`, `@stripe/stripe-js@^4.8.0`, `src/lib/stripe.ts`) + Bunny Stream signed HLS (`src/lib/bunny.ts`, `src/lib/tokens.ts` `videoSecurity`) + Zod dependency present but **unused in `src/`** (code_search `zod|z\.object` in `src` = 0 matches) + Vitest (`vitest.config.ts` node env, `src/**/*.test.ts`) + ESLint Next (`eslint.config.mjs` `next/core-web-vitals` + `next/typescript`) + custom Node e2e runner (`e2e/admin-matrix/run.js`, `package.json` `test:e2e`)
- **Last verified:** 2026-12-09 (Next.js 16 upgrade for the Freebuff Sites OpenNext adapter; `build` exit 0, `typecheck` clean, `vitest` 212/212, `lint` 0 err / 21 warn; Sites `prepare_next` succeeded with adapter 1.20.12; no e2e or live-site calls, migration still not applied)
- **Verification scope (Stage 2):** Re-read `AGENTS.md`, `PROJECT_GRAPH.md`, `PROJECT_SKILLS.md`, project-graph skill; verified all 12 API routes line-by-line (incl. `auth/refresh`, `auth/signup`, `auth/logout` resolved from Partially implemented → Verified); `LocalizedLearnClient.tsx` full read; `LocalizedDashboard.tsx` structural read (lines 1–180, clipped tail); `EnrollBox.tsx`, `SiteFooter.tsx`, `LangProvider.tsx`, `LocalizedMyCourses.tsx`, `LocalizedCourseDetail.tsx`, `SignupForm.tsx`; `supabase/migrations/*` vs `supabase/schema.sql` diff (identical table/RLS bodies); `e2e/admin-matrix/*.js` full read; `access.test.ts`, `courses/[slug]/page.test.ts`, `product-surfaces.test.ts`, `auth-session.test.ts`, `fake-supabase.ts`; code_search for `playback_tickets` (schema/migrations/graph only), `/api/consult` callers (none in site UI), `supabaseBrowser` consumers (none), `use server` in `src` (none), env-var consumers; glob confirmed 11 pages + 12 routes, no `middleware.ts`/`proxy.ts`.
- **Areas verified:** Everything in Stage 1 plus Stage 2 unknowns §11 items 2–8 resolved to `Verified in source` (see §11).
- **Still not verified (requires runtime/dashboard):** Live Supabase schema drift, RLS enforcement at runtime, `manual-proofs` bucket existence/policy, Bunny dashboard flags (HLS AES-128, Token Auth), Stripe webhook registration, production rendering/browser/HLS/staging-e2e. Stage 3 safe checks run: `lint` 0 errors/10 warnings, `typecheck` clean, `vitest` 25 files/154 passed; `test:e2e`/`build`/live calls NOT run. See `STAGE_3_FUNCTIONAL_AUDIT.md`.

## 2. Repository map and entry points

| Area | Path | Evidence |
|---|---|---|
| Root config | `package.json` (scripts `dev/build/start/typecheck/test/test:e2e/lint`), `tsconfig.json`, `next.config.ts` (security headers, `distDir` dev/prod split, remote images `**.bunny.net/ounder/supabase.co/lh3.googleusercontent.com`), `eslint.config.mjs`, `vitest.config.ts`, `.env.example`, `src/app/globals.css` | `Verified in source` |
| App entry | `src/app/layout.tsx` (RTL `<html lang="ar" dir="rtl">`, `metadataBase` from `configuredSiteOrigin()`, `viewport` theme `#403b3c`) | `Verified in source` |
| Site shell | `src/app/(site)/layout.tsx` → `LangProvider` + `CalligraffitiAtmosphere` + `SiteHeader` + `SiteFooter` | `Verified in source` |
| Frontend pages | 13 `src/app/(site)/**/page.tsx` (see §3), incl. `/dash/content` and `/dash/consultations`; no `loading.tsx`/`not-found.tsx`; error boundary only `src/app/(site)/error.tsx` | `Verified in source` |
| API routes | 13 `src/app/api/**/route.ts` (see §4, incl. `coupon/validate`); no `middleware.ts`/`proxy.ts`; no Server Actions | `Verified in source` |
| Shared UI | `src/components/*.tsx` (21 files) | `Verified in source` |
| Domain libs | `src/lib/*.ts` (15 modules + tests) | `Verified in source` |
| DB source of truth | `supabase/schema.sql` (391 lines), `supabase/seed.sql`, `supabase/migrations/20260930000000_initial_schema.sql` (identical body to schema), `supabase/migrations/20201001000000_admin_audit.sql` (audit table only) | `Verified in source` |
| Tests | 25 `src/**/*.test.ts` + `src/test/fake-supabase.ts` + `e2e/admin-matrix/{run,lib,suite-auth,suite-content,suite-people}.js` + `README.md` | `Verified in source` |
| Excluded | `node_modules/`, `.next/`, `.next-dev/`, `.git/`, `out/`, `build/` | Convention + eslint ignore |

```mermaid
flowchart LR
  layout["src/app/layout.tsx<br/>RTL + metadataBase"] --> siteLayout["src/app/(site)/layout.tsx<br/>LangProvider/Header/Footer"]
  siteLayout --> pages["11 pages: / /courses /courses/[slug]<br/>/learn/[slug] /my /dash<br/>/login /signup /consult /donate /vip"]
  pages --> comps["21 components<br/>Localized* + shell"]
  pages --> libs["src/lib/*<br/>supabase/access/bunny/stripe/i18n"]
  libs --> apis["12 API routes<br/>auth×4 me progress video-ticket<br/>consult manual-order<br/>stripe×2 admin"]
  apis --> db[("Supabase Postgres<br/>21 tables + RLS")]
  apis --> ext["Stripe + Bunny + manual-proofs"]
```

## 3. Frontend route and component graph

All pages are `force-dynamic` server components except `login`, `signup` (via `SignupForm`), `consult`, `donate` which are `use client`. No `loading`/`not-found` routes. No middleware. Language is client-side (`localStorage malooky.lang`, `document.dir` switch in `LangProvider`), not URL routing: `ar` RTL default, `en`/`zh` LTR.

### Page → component → API dependency table

| Route | Server/Client | Guard | Page → components | API consumed | Supabase boundary |
|---|---|---|---|---|---|
| `/` | Server | Public; `loadPageData("home")` → `LocalizedPageFailure` if unconfigured | `page.tsx` → `LocalizedHomePage.tsx` + `LocalizedHomeContent.tsx` + `HomeHero.tsx` | None (server reads DB directly) | `supabaseAdmin()`: published `courses`, `levels(id,course_id)`, approved `testimonials`×6, `student_works`×8, `faqs`×6, `top_students`×6 |
| `/courses` | Server | Public | `page.tsx` → `LocalizedCourseCard.tsx` + `LocalizedPageSection.tsx` | None direct | `supabaseAdmin()`: `kind=main` published courses + level counts |
| `/courses/[slug]` | Server + client island | Public; unpublished → `notFound()`; `loggedIn` bool | `page.tsx` → `LocalizedCourseDetail.tsx` (derived tree) → `EnrollBox.tsx` | `EnrollBox` → `POST /api/coupon/validate`, `POST /api/manual-order` (FormData+proof+coupon), `POST /api/stripe/checkout{type:course}` only while the Stripe toggle is on; free courses still enroll via checkout | Server selects display-only columns (`courses` 8, `lessons` 7 incl. `kind`, `lesson_videos` `lesson_id,lang` only) + `payment_methods(key,enabled)`; private ids/body/drive excluded (`page.test.ts`) |
| `/learn/[slug]` | Server + client | Login (`redirect /login`); level gate `levelUnlocked()`; locked → `LocalizedLearnMessage kind=locked`, empty → `kind=empty`; video lessons without an upload render as disabled «قريباً» entries and are excluded from the playable/progress lists | `page.tsx` → `LocalizedLearnClient.tsx` (`SecurePlayer`, `WatermarkOverlay`) + `LocalizedLearnMessage.tsx` | `SecurePlayer` → `POST /api/video-ticket{lessonId,lang}`; mark-done → `POST /api/progress{lessonId,completed}` | Server: course+levels+filtered lessons+own `access`+own `progress`; client never touches Supabase (fetch only) |
| `/my` | Server | Login | `page.tsx` → `LocalizedMyCourses.tsx` + `ProgressRing.tsx` | None direct | `supabaseAdmin()`: own `access`, published courses, all levels, `lessons(id,level_id,kind)`, own `progress`; derives `myCourseIds` incl. level-grant → course mapping |
| `/dash` | Server + client | `!me` → refresh; non-admin → `/my` | `page.tsx` → `LocalizedDashboard.tsx` (12 tabs incl. discounts + content link) + `DashboardOrders/Packages/Coupons/Consults` | `act()` → `/api/admin/action` | 17 reads + signed proof URLs (`manual-proofs`, 1h) |
| `/dash/content` | Server + client | Admin only | `page.tsx` → `ContentManager.tsx` | `/api/admin/action` (course publish, level/lesson CRUD, move, attach/detach video) | `courses/levels/lessons/lesson_videos` |
| `/dash/consultations` | Server + client | Admin only | `page.tsx` → `ConsultationManager.tsx` | `/api/admin/action` (types, slots, bookings) | `consultation_*` + archive `consult_requests` |
| `/login` | Client | Public; role redirect admin→`/dash`, student→`/my` | `page.tsx` (form) | `POST /api/auth/login{email,password}` | None in component |
| `/signup` | Client | Public | `page.tsx` → `SignupForm.tsx` | `POST /api/auth/signup` → `{confirmationRequired}` or session cookies + `/my` | None in component |
| `/consult` | Server + client | Login (`redirect /login?next=/consult`) | `page.tsx` → `ConsultBooking.tsx` | `POST /api/coupon/validate`, `POST /api/consult` | Server: active `consultation_types` + open future `consultation_slots` + own profile |
| `/donate` | Server + client | Public; hidden while Stripe toggle is off | `page.tsx` → `DonateForm.tsx` | `POST /api/stripe/checkout{type:donation}` → Stripe `url` | Server reads `payment_methods.stripe.enabled` |
| `/vip` | Server | None (redirect) | `page.tsx` → `redirect("/consult")`; `LocalizedVipPage.tsx` retained but unmounted | None | None |
| Error boundary | Client | N/A | `(site)/error.tsx` (local `malooky.lang`, `translate()`, `reset()`) | None | None |

Shell: `SiteHeader.tsx` (`GET /api/me` → role links, `POST /api/auth/logout`, `languages` selector), `SiteFooter.tsx` (no `/vip` link — retired-surface test), `LangProvider.tsx` (`localStorage`, `document.dir`, `MutationObserver` title guard, `pageMetadata`), `LocalizedCopy.tsx` (`uiCopy`), `CalligraffitiAtmosphere.tsx`, `SectionHeading.tsx`, `CourseCard.tsx`, `SignupForm.tsx`. Components import **zero** Supabase clients (code_search `from("@/lib/supabase")` in `src/components` = 0). `supabaseBrowser()` is defined but has **zero callers in `src/`** — all data flows through server `supabaseAdmin()` or API fetch. `Verified in source`.

## 4. Backend API and authorization graph

Conventions: `apiRoute(path,handler,context)` (`src/lib/api-error.ts`) — sanitized `{error}` shape, SQLSTATE→4xx mapping (23505→409 duplicate incl. slug/coupon, 23503→400 FK, 23502→400 not-null, 23514→400 check, `email_exists`→409), route-only logging; session routes wrap `withSession()` (`src/lib/auth-session.ts`, tested rotation in `auth-session.test.ts`). In-memory `rateLimit()` (`src/lib/ratelimit.ts`) — per-process `Map`, no persistence.

| Method + path | Handler | Auth / rate limit | Body / query | Tables / storage / external | Response / errors | Callers | R/W |
|---|---|---|---|---|---|---|---|
| `POST /api/auth/signup` | `auth/signup/route.ts` | Public; `signup:IP 5/min` | `{email≤254 regex, password 8–128}` | `supabaseAuth()` anon `signUp` only | `201 {ok,role:student,confirmationRequired?}` or session cookies; 400 invalid, 409 handled via api-error mapping | `SignupForm.tsx` | Auth insert |
| `POST /api/auth/login` | `auth/login/route.ts` | Public; `login:IP 10/min` | `{email,password}` | `supabaseAdminAuth().signInWithPassword` + `supabaseAdmin().profiles(role)` | `{ok,role}` + `sb-access-token/sb-refresh-token` httpOnly lax 14d; 401 bad creds | Login page, e2e | Read |
| `POST /api/auth/logout` | `auth/logout/route.ts` | None (clears cookies) | — | — | `{ok:true}`, maxAge 0 both cookies | `SiteHeader.tsx` | — |
| `GET /api/auth/refresh` | `auth/refresh/route.ts` | Public; `refresh:IP 20/min`; **`safeNext()` open-redirect guard** (must start `/`, no `//`, no `://`, else `/dash`) | `?next=` | `supabaseAdminAuth().refreshSession(sb-refresh-token)` | `302` to safe next + rotated cookies, else `302 /login` | `/dash` guard, e2e evil-redirect test | Session rotate |
| `GET /api/me` | `api/me/route.ts` via `withSession` | Optional session → `{user:null}` | — | `resolveUserSession` → `profiles(role)` | `{user:{id,email,role}|null}` | `SiteHeader.tsx` | Read |
| `POST /api/progress` | `progress/route.ts` | Login; no explicit rate limit | `{lessonId,completed}` | Entitlement chain (lesson→level→published course→siblings→`access`→`progress` via `lessonAccessible()`); upsert `progress(user,lesson,completed,now)` onConflict | `{ok:true}`; 401/403/404 | `LocalizedLearnClient.markDone` (dedup `doneInFlight`, auto-advance 600ms) | Read + upsert |
| `POST /api/video-ticket` | `video-ticket/route.ts` | Login; `vt:user:ip 60/min`; `bunnyConfigured()` else 503 | `{lessonId,lang ar|en}` | Same entitlement chain + `lesson_videos(lang=pickLang)` → legacy `lessons.bunny_video_id` fallback; `buildPlayback()` (`sha256(key+videoId+expires)`, `iframe.mediadelivery.net/embed/{lib}/{id}?token&expires&autoplay=0&preload=metadata&lang?`, TTL `tokenTtlSeconds` 4h) | `{embedUrl,expiresAt}`; 401/403/404/429/503 | `SecurePlayer` (retry `attempt`, localized error) | Read only |
| `POST /api/consult` | `consult/route.ts` | Login; `consult:IP 5/min` | `{slotId,name,email,whatsapp,note?,couponCode?}` | slot open+future + active type; conditional `update ... status='open'` (409 race), insert `consultation_bookings` snapshot, `rpc reserve_coupon`, Resend admin mail (best effort) | `{ok,booking}`; 400/401/409/429 | `ConsultBooking` | Slot update + insert + coupon reservation |
| `POST /api/manual-order` | `manual-order/route.ts` | Login; `manual:IP 6/min` | Multipart `{courseId?/packageId?/levelId?,whatsapp,fullName,email,proof≤8MB,couponCode?}` | `resolvePurchase` (published/active + DB price) → private upload → insert `manual_orders(pending)` with list/discount/amount → `rpc reserve_coupon` (rollback deletes row+file) | `{ok,orderId,listAmountCents,discountCents,amountCents}`; 400/401/404/409/429 | `EnrollBox` | Storage + insert + reservation |
| `POST /api/coupon/validate` | `coupon/validate/route.ts` | Login; `coupon:IP 15/min` | `{code,kind:course\|package\|level\|consultation,id}` | `resolvePurchase` + `couponQuote` (no reservation) | `{ok,code,listCents,discountCents,totalCents}` or 400 reason | `EnrollBox`, `ConsultBooking` | Read |
| `POST /api/stripe/checkout` | `stripe/checkout/route.ts` | Donation public; course/package login; `checkout:IP 20/min`; 503 if `!stripeEnabled()`, `siteUrl()` missing, or `payment_methods.stripe.enabled` is false (free course enrolls regardless); free course bypasses Stripe | `{type:donation{amountCents≥100,name?,email?}\|course{courseId}\|package{packageId}}` | `courses` (free → instant `access{free}` + `/my?enrolled=`), `packages(active)`; Stripe session `metadata{kind,userId,courseId/packageId}`, `customer_email`, success `/my?checkout=success` cancel `/courses?checkout=cancel`, donation success `/donate?thanks=1` | `{url}`; 400/401/404/503 | `EnrollBox`, Donate page | Read + Stripe create (+ free-grant write) |
| `POST /api/stripe/webhook` | `stripe/webhook/route.ts` | Stripe signature only (`STRIPE_WEBHOOK_SECRET`); no cookies | Raw body + `stripe-signature` | `constructEvent`; `checkout.session.completed` only → `donations` insert (kind=donation) / `access{source:purchase}` upsert (course; package expands `all_courses`→all published or `course_ids`) onConflict idempotent | `{received:true}`; 400 bad sig; 503 unconfigured; 404 unknown package | Stripe dashboard | Insert/upsert |
| `POST /api/admin/action` | `admin/action/route.ts` via `withSession` + `admin-audit.ts` | Admin only (`403` otherwise incl. anon/student — e2e asserted) | `{action,payload}`; manual per-case validation (no Zod) | `supabaseAdmin()` + `supabaseAdminAuth().admin.createUser` (2 cases); every success → `admin_audit_logs` (redacted, `auditWarning:true` on log fail) | `{ok:true,...}|{auditWarning}` or safe 4xx | `LocalizedDashboard act/run` serial queue | Per-action below |

### `/api/admin/action` — all 39 cases (declared `case "x"` count = 39, matches `e2e/run.js COVERED_ACTIONS`)

| Action | Purpose | Tables / side effects | Audit entity | Destructive? |
|---|---|---|---|---|
| `createUser` | Create auth user (email+pw 6–72 chars, `email_confirm:true`) | `auth.admin.createUser` → trigger `profiles` | `profile` (no filters → after-snapshot by returned id) | No (creates account) |
| `setRole` | Set `admin|student` | `profiles.update` | `profile` | No |
| `grant` | Upsert entitlement `{user,course?,level?,source}` | `access` upsert onConflict | `access` | No |
| `revoke` | Delete entitlement (scoped by course/level if given) | `access.delete` | `access` | **Yes — removes access** |
| `upsertCourse` | Create/edit draft (slug auto `slugify`, `is_published` preserved, rejects `kind=vip` 400, `setVip` literal 400 guard before switch) | `courses` upsert | `course` | No |
| `setCoursePublished` | Publish (validates title/slug, price-or-free, ≥1 level, ≥1 lesson) / unpublish | `courses.update` | `course` | No (reversible) |
| `deleteCourse` | **Always 409** guidance to unpublish | None | — (rejected pre-DB) | Blocked by design |
| `upsertLevel` | Create/edit level | `levels` upsert | `level` | No |
| `deleteLevel` | Delete level (cascades lessons/videos) | `levels.delete` | `level` | **Yes — cascades** |
| `upsertLesson` | Create/edit lesson (subsection/kind allowlists) | `lessons` upsert | `lesson` | No |
| `deleteLesson` | Delete lesson (cascades `lesson_videos`, `progress`) | `lessons.delete` | `lesson` | **Yes — cascades** |
| `approveOrder` | Idempotent (approved → returns `alreadyApproved`; rejected → 409); link/create user, grant `access{manual}`, status approved + `reviewed_by/at`, `rpc apply_coupon` | `manual_orders` + `access` + auth users + coupon | `manual_order` | No (grants) |
| `rejectOrder` | Pending only; rejected + note + reviewer, `rpc release_coupon` | `manual_orders.update` + coupon | `manual_order` | No |
| `upsertPackage` | Create/edit bundle | `packages` upsert | `package` | No |
| `deletePackage` | Delete bundle (orders set-null) | `packages.delete` | `package` | **Yes — orphans refs to set-null** |
| `upsertCoupon` | Upsert `{code, discount_type percent\|amount, percent_off\|amount_off_cents, max_uses?, starts_at?, expires_at?, status}`; keeps `used_count` on edit | `coupons` upsert | `coupon` | No |
| `deleteCoupon` | Delete coupon | `coupons.delete` | `coupon` | **Yes** |
| `togglePaymentMethod` | Enable/disable `stripe|whatsapp_transfer` | `payment_methods.update` | `payment_method` | No (toggle) |
| `savePaymentInstructions` | Edit AR/EN instructions | `payment_methods.update` | `payment_method` | No |
| `upsertTestimonial/deleteTestimonial` | Save/delete review (rating clamp 1–5) | `testimonials` | `testimonial` | Delete: yes |
| `upsertTopStudent/deleteTopStudent` | Save/delete featured student | `top_students` | `top_student` | Delete: yes |
| `upsertWork/deleteWork` | Save/delete student work | `student_works` | `student_work` | Delete: yes |
| `upsertFaq/deleteFaq` | Save/delete FAQ | `faqs` | `faq` | Delete: yes |
| `setConsultStatus` | `contacted|closed` (any string passes through, defaults contacted) | `consult_requests.update` | `consult_request` | No |
| `setVip` | Upsert `vip_config id=1` — **unreachable: early `return 400` guard before switch** (line ~52) + e2e expects 400; dashboard `ACTION_COPY` still lists it | None (blocked) | Intended `vip_config` | Blocked/retired |
| `attachVideo` | Upsert `{lessonId,lang,bunnyVideoId,replace?}` — **409 if that language already exists** unless `replace:true`; syncs `lessons.langs` | `lesson_videos` upsert + `lessons.update(langs)` | `lesson_video` | No |
| `detachVideo` | Remove one language video + resync `langs` | `lesson_videos.delete` | `lesson_video` | Yes — removes video link |
| `moveContent` | Swap sort with neighbour (`entity: course\|level\|lesson`, `direction: up\|down`) | two `update({sort})` | entity row | No |
| `setCouponStatus` | `active\|paused\|stopped` | `coupons.update(status)` | `coupon` | No |
| `upsertConsultationType` | Type name/description/duration 15–240/price/active | `consultation_types` upsert | `consultation_type` | No |
| `deleteConsultationType` | Delete type (cascades slots) | `consultation_types.delete` | `consultation_type` | **Yes — cascades slots** |
| `createConsultationSlots` | Bulk `{typeId,startsAt[]}` open slots (`ignoreDuplicates`) | `consultation_slots` upsert | `consultation_slot` | No |
| `deleteConsultationSlot` | Delete non-booked slot (409 when booked) | `consultation_slots.delete` | `consultation_slot` | Yes |
| `setConsultationSlotStatus` | Open/close a non-booked slot | `consultation_slots.update` | `consultation_slot` | No |
| `setBookingStatus` | `confirmed\|cancelled\|completed`; cancel reopens slot + `release_coupon` | `consultation_bookings.update` + slot + coupon | `consultation_booking` | Cancel is destructive to the booking |

## 5. Domain model and database graph

Source: `supabase/schema.sql` ≡ `supabase/migrations/20260930000000_initial_schema.sql` (table/RLS bodies identical — verified by read); `20261001000000_admin_audit.sql` adds only `admin_audit_logs` + indexes + admin-select policy; `seed.sql` re-runnable preserves operator values (vip off, 3 settings, 2 payment methods, no demo content).

```mermaid
erDiagram
  profiles ||--o{ progress : "user_id cascade"
  profiles ||--o{ access : "user_id cascade"
  courses ||--o{ levels : "course_id cascade"
  levels ||--o{ lessons : "level_id cascade"
  lessons ||--o{ lesson_videos : "lesson_id cascade"
  lessons ||--o{ progress : "lesson_id cascade"
  courses ||--o{ access : "nullable course_id cascade"
  levels ||--o{ access : "nullable level_id cascade"
  lessons }o--|| faqs : "video_lesson_id set-null"
  packages }o--|| manual_orders : "package_id set-null"
  courses }o--|| manual_orders : "course_id set-null"
  levels }o--|| manual_orders : "level_id set-null"
  profiles }o--|| manual_orders : "user_id set-null"
  profiles }o--|| admin_audit_logs : "actor_id set-null"
```

Indexes/constraints (Verified): `courses.slug unique`, `access unique(user,course,level)`, `progress PK(user,lesson)`, `lesson_videos unique(lesson,lang)`, `coupons.code PK`, `payment_methods.key unique`, `admin_audit_logs(created_at desc)`, `(entity_type,entity_id)`; checks: `role`, `kind`, `relation`, `subsection`, `lesson kind`, `access.source`, `order status`, `rating 1–5`, `percent 1–100`, `vip id=1`; trigger `handle_new_user()` auto-profile; helper `is_admin()` (`profiles.role=admin` + `auth.uid()`).

### 2026-12-02 additions (`20261202000000_content_discounts_consultations.sql`, mirrored in `schema.sql`)

- `coupons`: `discount_type(percent|amount)`, nullable `percent_off`, `amount_off_cents`, `max_uses`, `used_count`, `starts_at`, `status(active|paused|stopped)`; **`active` dropped** (migration converts true→active, false→paused). Value check enforces one of the two discount shapes.
- `coupon_redemptions`: `code→coupons`, user, `order_kind(course|package|level|consultation)`, `order_id`, list/discount cents, `status(reserved|applied|released)`, unique(code,kind,order_id).
- `manual_orders`: `list_amount`, `discount_cents`, `coupon_code→coupons`, `reviewed_by`, `reviewed_at`; `amount` = final payable.
- `consultation_types` (duration 15–240, price, active, sort); `consultation_slots` (type, `starts_at`, `status(open|booked|closed)`, unique(type,starts_at)); `consultation_bookings` (`slot_id`, user, name/email/whatsapp, note, price/discount/total snapshots, coupon, `status(pending|confirmed|cancelled|completed)`, admin_note); partial unique index `consultation_bookings_active_slot_idx` on `slot_id` where status in (pending,confirmed,completed) — a cancelled booking frees the slot. The migration drops the earlier full `consultation_bookings_slot_id_key` constraint.
- SQL helpers: `coupon_quote` (read-only), `reserve_coupon` (row lock + use check + redemption insert + `used_count++`), `release_coupon`, `apply_coupon`; all four revoke EXECUTE from `PUBLIC`, `anon` and `authenticated` — Postgres' default `PUBLIC` grant plus Supabase's `anon`/`authenticated` grants — and grant it only to `service_role`.
- RLS: types public-read when active; slots public-read when open+future; bookings own-or-admin; redemptions admin-read; all writes service-role. `consult_requests` stays admin-read as a read-only archive.
- `payment_methods.stripe` is set disabled by the migration (online payment off by default; dashboard toggle re-enables).

RLS (all `enable row level security`, Verified): public-select only published courses/levels/videos, active packages, all faqs/top_students/payment_methods/vip/settings, approved testimonials/works; `progress` owner-all (`auth.uid()=user_id` both sides); `access`/`manual_orders` owner-or-admin select; `consult_requests`/`donations`/`admin_audit_logs` admin-select; `coupons`/`playback_tickets` select-`false`; **zero anon insert/update policies on content tables** — all writes via `service_role`. `playback_tickets` has **zero readers/writers in `src/` and `e2e/`** (only DDL+policy hits) → `Planned/unused`, not wired.

Four clients (`src/lib/supabase.ts`, Verified): `supabaseBrowser()` (anon, persist on — **0 callers**), `supabaseAuth()` (anon, persist off — signup only), `supabaseAdmin()` (service-role, no session — all data reads/writes incl. server pages + all API data paths), `supabaseAdminAuth()` (service-role, auth ops only — login/refresh/createUser; comment warns never to mix data calls on it or `persistSession` breaks RLS). Service-role key never imported in `src/components` (0 matches) → no browser-bundle leak by construction; browser learns only `{user,role}` via `/api/me` + cookies.

## 6. Business workflow and data-flow diagrams

```mermaid
flowchart LR
  enroll["Enroll: Stripe checkout<br/>OR manual transfer + proof"] --> grant["access row<br/>purchase/manual/free/grant"]
  grant --> learn["/learn/[slug]<br/>levelUnlocked + lessonAccessible"]
  learn --> ticket["POST /api/video-ticket<br/>signed Bunny embedUrl"]
  ticket --> watch["Watch HLS + watermark"]
  watch --> prog["POST /api/progress<br/>completed=true"]
  prog --> unlock["100% prev level → next sequential<br/>OR unrelated immediate"]
```

```mermaid
flowchart LR
  co["checkout{course|package|donation}"] --> sess["Stripe session<br/>metadata kind/user/ids"]
  sess --> wh["webhook checkout.session.completed<br/>signature verify"]
  wh --> acc["access purchase upsert<br/>or donations insert"]
```

```mermaid
flowchart LR
  mo["manual-order<br/>proof ≤8MB"] --> bucket["manual-proofs/proofs/*<br/>private"]
  bucket --> pend["manual_orders pending"]
  pend --> dash["DASH approve/reject"]
  dash --> acc2["access manual + user link/create"]
```

| Workflow | Enforcement points (source) | Status |
|---|---|---|
| Sequential unlock | `access.ts:levelUnlocked()` — free open; index 0 open; else `levelProgress(prev)≥100`; direct level grant bypasses; `lessonAccessible()` additionally requires course row for enrolled sequential levels; API re-checks in `progress` + `video-ticket`; page gate in `learn/[slug]`; unit-tested (`access.test.ts`: 100% boundary, empty-prev-level false, `completed:false` false) | `Verified in source` |
| Independent unlock | `relation=unrelated` → `hasCourseRow(course)||hasLevelRow(level)`; no 100% requirement; tested (`level-independent` cases) | `Verified in source`, distinct from sequential |
| Video delivery | Entitlement → `lesson_videos(lang=pickLang)` → legacy `lessons.bunny_video_id` → `bunny.buildPlayback()` 4h HLS URL; `SecurePlayer` fetch+retry; moving `WatermarkOverlay(name·email)` + `stars(5)` decoy; `playbackTicketSeconds` (10min) and `playback_tickets` table **defined but never consumed** → stateless URL is the mechanism | `Verified in source`; ticket table `Planned/unused` |
| Video dubbing | Admin pastes URL/ID → `video.parseBunnyVideoId()` → `attachVideo` → `lesson_videos` upsert; `LessonEditor` in dashboard | `Verified in source` + `video.test.ts` |
| Progress | `markDone` dedup (`doneInFlight`+`isDone`), `POST /api/progress`, local state patch, auto-advance 600ms guarded by `currentSelection`; `levelProgress/courseProgress` recompute; `ProgressRing`, `LocalizedMyCourses` | `Verified in source` |
| Stripe payments | Free course → instant `access{free}`; paid → Stripe session; webhook grants purchase rows (package expands `all_courses`/ids); upsert onConflict = idempotent replay; no refund/cancel path in code; 503 without keys/origin; error mapping sanitized | `Verified in source`; refunds `Missing` |
| Manual orders | Login required → server-resolved product price → optional coupon (quote then atomic reservation) → proof upload → pending row with list/discount/amount → DASH review (approve grants access + applies redemption; reject releases coupon); signed proof URLs; orphan file removed on DB-insert failure | `Verified in source`; bucket/signing `Unverified at runtime` |
| Discounts | `coupons.ts` state (active/paused/stopped/not-started/expired/exhausted) + clamped percent/fixed math; `/api/coupon/validate` preview; `reserve_coupon` RPC locks the row; approval applies, rejection/cancel releases | `Verified in source`; live migration not applied |
| Consultations | Login → `/consult` lists active types + open future slots → booking locks the slot conditionally (409 race) → snapshot price/coupon → admin Resend email (best effort) → DASH confirm/cancel/complete (cancel reopens slot + releases coupon); `/dash/consultations` manages types/slots; `consult_requests` read-only archive | `Verified in source`; email delivery + migration `Unverified at runtime` |
| Donations/testimonials/works/faqs/packages/coupons/VIP | Donate → Stripe donation session → webhook `donations`; DASH CRUD for packages/coupons/testimonials/top/works/faqs/payment-methods; `/vip` redirects `/consult`; `setVip`/vip-course/upsert paths return 400 (retired, e2e asserts); homepage no longer queries `vip_config` (retired-surface test) | `Verified in source`; VIP live flow `Retired` |
| DASH 16-table hotspot | `dash/page.tsx`: `profiles(500)+courses+levels+lessons+lesson_videos+packages+coupons+manual_orders(200)+payment_methods+testimonials(100)+top_students+student_works(100)+faqs+donations(200)+access(2000)+progress(5000)` via `loadRequiredPageQueries` + `admin_audit_logs(100)` best-effort + signed proof URLs; content and consultation data load only on their own admin pages | `Verified in source` |

## 7. Authentication, roles, and session graph

```mermaid
flowchart LR
  signup["POST /api/auth/signup<br/>anon, no session"] --> login["POST /api/auth/login<br/>adminAuth signIn"]
  login --> cookies["sb-access-token + sb-refresh-token<br/>httpOnly lax 14d"]
  cookies --> me["GET /api/me<br/>resolveUserSession"]
  me --> refresh["GET /api/auth/refresh<br/>safeNext + rotate"]
  cookies --> dash["/dash admin only<br/>/learn /my login"]
  cookies --> adminAPI["POST /api/admin/action<br/>admin only"]
```

- Signup → optional session (`confirmationRequired` when Supabase mail confirmation on). Login → role from `profiles`. `resolveUserSession({throwOnError,refresh})` reads `sb-access-token` (fallback `sb:token`), `probeUser`, optional refresh, role lookup (default `student`). `withSession` persists rotated cookies (tested). Server pages use `getUserFromCookies` (no refresh by design). `GET /refresh` now `Verified in source` (safeNext, 20/min, rotate-or-login). Roles `admin|student` only. No password-reset, no revocation list, ratelimit is per-process only. `Verified in source`.

## 8. Integrations, jobs, storage, and configuration

| Integration | Verified behavior | Remaining runtime check |
|---|---|---|
| Supabase | 4 clients with session/data separation; RLS as §5; `is_admin()` definer; trigger auto-profile | Live drift, RLS live test, mail flow |
| Bunny | `bunnyConfigured()` gate; `signPlaybackToken sha256(key+id+expires)`; `buildPlayback` embed; `createVideo/uploadVideo/deleteVideo` defined but **no callers in routes/UI** (admin upload path is Bunny dashboard → paste ID); `tokenTtlSeconds` 4h used, `playbackTicketSeconds` unused | Dashboard HLS AES-128 + Token Auth flags, pull-zone origins, HLS failure UX |
| Stripe | `stripeEnabled()` (both keys), `siteUrl()` origin validation (`http(s)`, no path/query), `currency()` default USD; checkout×3 kinds; webhook single-event grants | Webhook registration at `/api/stripe/webhook` + `checkout.session.completed`, live/test keys, refunds |
| Manual-proofs | Private bucket `manual-proofs`, `proofs/` prefix, service-role upload, 8MB image cap, orphan cleanup | Bucket exists/private/policy |
| WhatsApp | `buildTrainerWhatsAppUrl()` E164-only else null → setup message; env `NEXT_PUBLIC_TRAINER_WHATSAPP_NUMBER` | Number value (env only) |
| i18n | Site `ar/en/zh` client-side; video `ar/en`; `dict`+`copyRows→uiCopy`, `translate/localizedField/formatDate/localizeApiError`, `pageMetadata/dirFor/t` (LangProvider) | Visual RTL/LTR QA (no tests run) |
| Tokens | `brand/palette/radii/shadows/videoSecurity(4h/unused-10min/AES-128/DRM-off/60-per-min)/payments(USD/manual-proof+whatsapp/donation presets)` | Operator brand values |

Env names only: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `BUNNY_LIBRARY_ID`, `BUNNY_STREAM_KEY`, `BUNNY_TOKEN_AUTH_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CURRENCY`, `NEXT_PUBLIC_TRAINER_WHATSAPP_NUMBER`. Consumers mapped by code_search. `Verified in source`. No queues/jobs/outbound webhooks.

## 9. Tests and developer commands

| Command | Effect | Safety |
|---|---|---|
| `npm run dev` | `next dev` (`.next-dev/`) | Safe local |
| `npm run lint` | `eslint src next.config.ts eslint.config.mjs` | Safe static |
| `npm run typecheck` | `tsc --noEmit` | Safe static |
| `npm test` | `vitest run` (node, `@` alias) | Safe (mocked `fake-supabase`, no live DB) |
| `npm run test:e2e` | `node e2e/admin-matrix/run.js` requires `BASE_URL` | **Staging-only, writes/deletes live data**; static coverage gate (30/30 cases) + 3 suites (auth/content/people) + teardown; exit 0/1/2 |
| `npm run build/start` | `next build/start` (`.next/`, `NEXT_PUBLIC_*` baked) | Needs real env |

Coverage (31 files, 210 tests): routes admin (+content/consultation actions)/login/refresh/signup/consult/manual-order/coupon-validate/progress/checkout/webhook/video-ticket; libs access/admin-audit/api-error/auth-session/client-api/coupons/content-tree/consultations/email/i18n/page-data/product-surfaces/site-origin/supabase/video/whatsapp; pages courses-[slug]/dash/vip. `product-surfaces.test.ts` now locks the consultation booking surface (form + DB slots). `fake-supabase.ts` in-memory `from/select/eq/in/order/limit/maybeSingle/upsert/insert/update/delete` harness. `product-surfaces.test.ts` locks retired surfaces (no `/vip` links, no homepage vip query, no DASH vip tab, consult = WhatsApp only). No Playwright/Cypress in deps. Stage 2 ran **no** tests/builds per safety. `Verified in source`.

## 10. High-risk edges and side effects

- DASH single-page 17-table service-role load (5000 progress rows) — pagination absent; changes affect all admin tabs.
- Cascades: `courses→levels→lessons→{videos,progress}`; `deleteLevel/deleteLesson` silent cascades; `revoke`/`deleteCoupon/deleteFaq/...` hard deletes; `deleteCourse` blocked 409.
- Money: webhook sole purchase granter; package shape mismatch breaks grants; free-checkout writes access directly; no refunds.
- Files: manual-order orphan cleanup only on insert-fail; no virus/type validation beyond `image/*` + 8MB.
- Video URLs expiring — never persist; `playback_tickets`/`playbackTicketSeconds` are decoys — do not build on them.
- Ratelimit per-process — multi-instance/restart resets; checkout has **no** rate limit; consult/signup/manual/login/refresh/video-ticket do.
- Audit best-effort (`auditWarning`), redacted PII regex; `setConsultStatus` accepts arbitrary status strings.
- Sanitized errors — never forward raw DB/Stripe text (allowlist + SQLSTATE mapping).

## 11. Open questions and unverified edges (Stage 1 → Stage 2)

| Unknown (Stage 1) | Stage 2 resolution | Status |
|---|---|---|
| Live DB drift | Only checked-in SQL compared; no live queries per safety | `Unverified at runtime` — compare live `\d`/history in staging |
| `playback_tickets` purpose | DDL+RLS only; zero `src/`+`e2e/` references; stateless signed URL is the mechanism; `playbackTicketSeconds` also unused | `Planned/unused` — confirm obsolete vs future before reuse |
| Public consult form | Replaced: `/consult` is now an authenticated booking flow backed by `consultation_types/slots/bookings`; `/api/consult` is the booking endpoint (login + slot lock) | `Verified in source` (live migration/email unverified) |
| Refresh route behavior | `GET /api/auth/refresh`: safeNext guard, 20/min, `sb-refresh-token` → rotate → 302 safe-next else 302 login | `Verified in source` |
| `LocalizedDashboard` internals | 10 tabs, serial queue, `act/run`, stats, `ACTION_COPY` 30 labels, `LessonEditor.parseBunnyVideoId`, payments note with Stripe env hint | `Verified in source` (tail lines clipped by reader, structure confirmed) |
| `LocalizedLearnClient` internals | `SecurePlayer` ticket fetch+retry, `WatermarkOverlay` mover, `markDone` dedup+auto-advance, vlang localStorage, subsection sidebar | `Verified in source` |
| DASH 17-table hotspot | Exact query list captured (§6) | `Verified in source` |
| In-memory limiter | Protected: login/signup/refresh/consult/manual-order/video-ticket; **checkout none**; `Map`, per-instance, reset on restart/scale | `Verified in source`; multi-instance `Unverified` |
| Stripe webhook config | Single event, signature verify, idempotent upserts, 503 guards | `Verified in source`; dashboard registration `Unverified` |
| Manual-proofs bucket/policy | Private `manual-proofs`, `proofs/` paths, service-role only | `Unverified at runtime` — list bucket + policy in staging |
| Bunny dashboard settings | Code requires Token Auth + library ID + stream key + token key; HLS AES-128 referenced in comments/tokens | `Unverified at runtime` — confirm flags + origins in Bunny |

---

*Graph maintenance: for each future task read this file first, verify affected source files, and update only the affected sections per `.agents/skills/project-graph/SKILL.md` Workflow C.*
