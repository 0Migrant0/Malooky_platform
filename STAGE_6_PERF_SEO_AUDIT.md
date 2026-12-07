# Stage 6 — Performance & SEO Audit (static source, no build/probe run)

No `next build`, no Lighthouse, no bundle analysis, no live probes. Static signals only.

## Rendering model — everything dynamic
- All traced pages/routes declare `export const dynamic = "force-dynamic"`. Zero static/ISR: every hit server-renders and re-queries Supabase. Predictable for auth-gated pages, wasteful for public catalog/home (published courses, testimonials, FAQs change rarely).
- No `fetch` caching, no `revalidate`, no CDN cache headers traced. Dash's 17 parallel queries + learn's select-all-lessons amplify per-hit cost (Stage 3 items 20–21).

## Data shape
- `select("*")` on courses/levels/lessons/profiles in learn/dash/my; client receives JSON-stringified slices, but the server still reads full rows. Narrow to needed columns on hot paths (catalog, learn, my).
- Caps without pagination (500/200/2000/5000/100) bound worst-case but silently truncate; add counts + pagination or explicit "showing latest N" copy.

## Assets & delivery
- Raw `<img>` (4 sites) skips `next/image` optimization; no `priority`/`sizes`/`loading` traced. Bunny iframe embeds are third-party heavy; preload only `metadata` (good).
- Security headers present; no CSP/HSTS traced (platform may inject). `distDir` split dev/prod avoids artifact clashes — fine.
- Deps lean (Next/React/Supabase/Stripe/zod). `zod` import usage unverified — if unused, remove to trim surface. No bundle audit run.

## SEO / metadata
- Page `metadata` is bare (`title` only on dash/my; home/courses/learn titles not traced). No `description`, OG/Twitter, canonical, hreflang (ar/en/zh!), JSON-LD (Course/FAQ), sitemap, or robots traced. Trilingual content without hreflang is the biggest SEO gap.
- Slugs use `slugify` + unique handling via DB constraints (409 mapping good). Unpublished → 404 correctly (good for index hygiene).

## Web Vitals (predicted, not measured)
LCP at risk from unoptimized cover/work images; CLS risk from un-sized `<img>`; INP risk on dash (17-table render, no virtualization). Measure before claiming any fix wins.

## Unverified
Build output, route bundle sizes, Supabase query latency at p50/p95, RLS vs service-role latency, Bunny TTFB per region, real LCP/CLS/INP, crawler rendering of JS-driven learn player.
