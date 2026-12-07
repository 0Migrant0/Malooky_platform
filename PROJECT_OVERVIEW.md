# Project Overview — Malooky (discovery doc, Stage 2)

Arabic calligraffiti learning platform. Next.js 15 App Router + React 19 + TypeScript + Supabase (Postgres/Auth/Storage) + Stripe + Bunny Stream. RTL Arabic-first, trilingual site (ar/en/zh), per-language video dubs (ar/en).

## How it fits together

- **Site shell** (`src/app/layout.tsx` + `(site)/layout.tsx`): RTL root, `LangProvider` (client-side `malooky.lang`, `document.dir`), `SiteHeader` (session via `GET /api/me`), `SiteFooter`, atmosphere background.
- **Public catalog** `/`, `/courses`, `/courses/[slug]`: server-rendered from `supabaseAdmin()` (published only, display-only columns); enrollment via `EnrollBox` → Stripe checkout or manual transfer with proof.
- **Learning** `/learn/[slug]` + `/my`: login-gated; `levelUnlocked` (sequential 100% vs unrelated immediate) + `lessonAccessible` enforced in page **and** both APIs; signed Bunny HLS per watch (`POST /api/video-ticket`); progress via `POST /api/progress`; moving watermark (`name·email`).
- **Admin** `/dash`: admin-gated single page, 17-table load, 10 tabs, serial `POST /api/admin/action` (30 audited cases); publish validation; deletes cascade except courses (blocked 409); VIP retired (400 guards).
- **Money**: Stripe checkout → webhook grants (`purchase`) or donations; manual orders → private `manual-proofs` → approve/reject → `manual` grants.
- **Support flows**: WhatsApp private lessons (no site consult form; `POST /api/consult` + DASH lifecycle kept); donations; testimonials/works/faqs/packages/coupons managed in DASH.

## Boundaries that matter

- Browser never holds service-role: components make zero Supabase imports; `supabaseBrowser()` unused; all data via server `supabaseAdmin()` or API fetch; session is httpOnly cookies + `withSession` refresh.
- Errors sanitized (`api-error` allowlist + SQLSTATE mapping); audit best-effort (`auditWarning`); ratelimit per-process (checkout has none).
- `playback_tickets` table + `playbackTicketSeconds` + `setVip` path + `/vip` page + ` LocalizedVipPage` are unused/retired — do not build on them.

See `PROJECT_GRAPH.md` (map) and `ARCHITECTURE_DISCOVERY_REPORT.md` (inventories) for evidence.
