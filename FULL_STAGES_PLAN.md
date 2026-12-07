# Malooky — Full 8-Stage Audit & Delivery Plan (consolidated)

Source roadmap: shared 8-stage plan (chat link) + `PROJECT_GRAPH.md` + `ARCHITECTURE_DISCOVERY_REPORT.md` + stage reports in this repo. Status as of 2026-11-08.

## Stage map
| # | Stage | Objective | Status |
|---|-------|-----------|--------|
| 1 | Project graph & skills | Baseline map, skill selection, safety rules | DONE (`PROJECT_GRAPH.md`, `PROJECT_SKILLS.md`, `AGENTS.md`) |
| 2 | Architecture verification | Routes/pages/services/model/workflows/auth/integrations inventory | DONE (`ARCHITECTURE_DISCOVERY_REPORT.md`, `PROJECT_OVERVIEW.md`, graph update) |
| 3 | Functional & business-logic audit | Every page/form/workflow traced; safe local checks; Confirmed/Broken/Unverified lists | DONE static (`STAGE_3_FUNCTIONAL_AUDIT.md`, 24 items); runtime (browser/staging e2e) OPEN |
| 4 | Security & code-quality audit | AuthZ, validation, RLS, secrets, deps, error hygiene, headers | DONE static (`STAGE_4_SECURITY_AUDIT.md`); live verification OPEN |
| 5 | UI/UX + responsive + RTL + a11y | Rendering, navigation, trilingual layout, accessibility | DONE static (`STAGE_5_UI_UX_AUDIT.md`); browser/device passes OPEN |
| 6 | Performance & SEO | Bundle, queries, vitals, metadata/hreflang/sitemap | DONE static (`STAGE_6_PERF_SEO_AUDIT.md`); measurement OPEN |
| 7 | Consolidated fix plan | Prioritized, dependency-ordered batches A–E with gates | DONE (`STAGE_7_FIX_PLAN.md`) |
| 8 | Implementation & verification | Fix + regression + graph updates | DONE for Batches A–B safe parts (`STAGE_8_IMPLEMENTATION.md`); C–E OPEN |

## Dependencies & gates
- 1→2→3→4→5→6 are read-only and sequential; each ends with a report, no source changes.
- 7 consumes 3–6 findings; no code until 7 is reviewed.
- 8 runs batch by batch; each batch ends with `typecheck + lint (warnings must not grow) + vitest`. No `test:e2e`, `build`, or live calls without separate staging authorization (e2e writes/deletes live staging data; never production).
- Safety (always): no source/schema/migration/seeder changes unless the task explicitly asks; no installs/env/credential changes unless asked; no secret values in docs/source/chat; `AGENTS.md` graph workflow (read graph → trace → verify → update affected sections only).

## What 8 already delivered
A1 published-checks (checkout + webhook), checkout rate limit, manual target validation, package fan-out on approve, revoke scoping, status/source allowlists, password floor parity, generic Bunny 503. Verified: typecheck clean, vitest 160/160, lint 0 err/10 warn.

## What remains (in order)
1. Runtime verification (needs staging auth): `BASE_URL` staging e2e, Stripe test-mode + webhook, Bunny playback, bucket/RLS dashboard checks, browser HLS/RTL QA.
2. Batch C product decisions: coupons (wire vs delete), `stripe_price_id` (expose vs drop reads), VIP remnants, `consult`-kind, playback tables, unused `zod`/`requestId`.
3. Batch D: narrow `select(*)`, learn scoping, pagination/counts, `next/image` ×4, per-page metadata + hreflang + sitemap/robots.
4. Batch E hardening: logout revocation review, RLS deny-by-default proof, secret-rotation drill, query-latency measurement.
5. Re-run full gates + update `PROJECT_GRAPH.md` affected edges after each batch.

## File index
`PROJECT_GRAPH.md` · `PROJECT_SKILLS.md` · `AGENTS.md` · `ARCHITECTURE_DISCOVERY_REPORT.md` · `PROJECT_OVERVIEW.md` · `STAGE_3_FUNCTIONAL_AUDIT.md` · `STAGE_4_SECURITY_AUDIT.md` · `STAGE_5_UI_UX_AUDIT.md` · `STAGE_6_PERF_SEO_AUDIT.md` · `STAGE_7_FIX_PLAN.md` · `STAGE_8_IMPLEMENTATION.md` · this plan.
