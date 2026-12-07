# Project Skills — Selection Reference

Source: all 19 `.agents/skills/*/SKILL.md` inspected (headers + full read for the 8 most relevant). Do not assume a skill applies — match the trigger below. Default starting point for every task is `project-graph`.

## Core — load first when relevant

| Skill | What it does | Activate when | Malooky relevance |
|---|---|---|---|
| `project-graph` | Source-verified architecture/dependency map (`PROJECT_GRAPH.md`); Workflows A (start task), B (build graph), C (maintain after changes) | Start of every task; before cross-layer changes; after adding/removing routes, pages, models, migrations, integrations, tests | **Always first.** This project already has `PROJECT_GRAPH.md` — read it, then verify only affected files |
| `find-skills` | Discovers/installs new skills via `npx skills find/add` + skills.sh leaderboard | Only when no installed skill covers the need | Rare; Stage 1 forbids installs — note the gap, don't install |
| `tdd` | Red→green loop, seam selection, anti-patterns (implementation-coupled, tautological, horizontal slicing) | Bug fixes and behavior changes where a failing test can precede the fix | High — 25 Vitest files + e2e matrix; agree on seam (e.g. `access.ts` pure logic vs API route) before writing |
| `diagnosing-bugs` | 6-phase loop: build tight red-capable feedback loop → reproduce/minimize → ranked hypotheses → instrument → fix+regression → cleanup; redact secrets | Unexpected behavior, failing/slow paths, flaky progress/video-ticket/admin-action bugs | High — use for learn/video/progress/checkout failures; build `vitest` or curl repro first, no guessing |

## Frontend / React — only where React is actually used (this project is React 19 + Next.js 15, so usually relevant)

| Skill | What it does | Activate when | Combines / overlaps |
|---|---|---|---|
| `frontend-design` | Distinctive visual direction, token-first plan, critique pass; warns against generic SaaS-card/cream+terracotta defaults | New UI or reshaping existing UI (home, course detail, learn room, DASH) | Pair with `web-design-guidelines` for the a11y/UX floor; **do not** load for API/DB-only tasks |
| `web-design-guidelines` | Reviews UI code against fetched Vercel Web Interface Guidelines (`file:line` findings) | Interface review, accessibility audit, pre-ship UI check | Fetch fresh guidelines each review; overlaps `frontend-design` on taste but is compliance-focused — use design to create, guidelines to verify |
| `vercel-react-best-practices` | 70 Vercel perf rules (waterfalls, bundle, server/client fetching, re-renders); React 19 aware | Writing/reviewing/refactoring React/Next.js code, data-fetching, bundle work | Overlaps `vercel-composition-patterns` on component shape — best-practices = performance, composition = API shape; load the rule subset, not all 70 |
| `vercel-composition-patterns` | Compound components, render props, context providers; fixes boolean-prop sprawl | Refactoring prop-heavy components (`LocalizedDashboard`, `LocalizedLearnClient`, `EnrollBox`) or building reusable UI | Pair with `improve-codebase-architecture` when the seam itself is wrong |
| `agent-browser` | Fast CDP browser CLI (`skills get core` first); forms, clicks, screenshots, scraping, Electron/Slack/Sandbox/AgentCore variants | Real browser interaction: exploratory QA, login/checkout/video flows, visual bug hunts | Prefer over hand-rolled Playwright; pair with `webapp-testing` when the task needs repeatable local scripts |
| `webapp-testing` | Playwright-via-Python toolkit + `scripts/with_server.py` lifecycle for local webapps | Verifying local frontend behavior, debugging UI, screenshots/logs in a repeatable script | Overlaps `agent-browser` on browser driving — browser = interactive/QA, webapp-testing = scripted local verification; don't load both by default |

## Security / audit — load deliberately, never all at once

| Skill | What it does | Activate when | Combines / overlaps |
|---|---|---|---|
| `audit-context-building` | Pre-hunt understanding: per-function assumptions/guarantees/dependencies → `audit-context/DOSSIER.md`; no verdicts/fixes in this phase | Start of audit, threat model, or architecture review on unfamiliar code | **Always before** `semgrep`, `sarif-parsing`, `variant-analysis`, `sharp-edges`, `supply-chain-risk-auditor`, `fp-check`; not worth it for code already understood |
| `semgrep` | Runs versioned Semgrep scan (auto language detect, third-party rulesets, mandatory plan-approval gate, `scripts/run-scans.sh`, merged SARIF) | Asked to scan for vulnerabilities / static analysis with approval flow | Produces SARIF → hand to `sarif-parsing`; candidates → `fp-check`; pattern family → `variant-analysis` |
| `sarif-parsing` | Reads/processes SARIF (CodeQL/Semgrep) with severity-resolution-first jq/Python recipes; does NOT run scans | Interpreting, deduping, aggregating, gating on existing SARIF | Downstream of `semgrep`/CodeQL only; never for direct source review |
| `fp-check` | Verifies a *specific suspected* bug (Standard vs Deep path, 6 gates) → TRUE/FALSE POSITIVE with evidence | "Is this finding real/exploitable?" — one claim at a time | After a scan or review produces suspects; rejects pattern-matching without data-flow tracing |
| `variant-analysis` | Hunts *other instances* of a known bug; exact-match → generalize one element at a time | Immediately after a bug is found ("are there others like this?") | Needs a root cause in hand — not for initial discovery (that's `audit-context-building`) |
| `sharp-edges` | Misuse-resistance review: algorithm-choice, dangerous defaults, primitive-vs-semantic APIs, config cliffs, silent failures | Reviewing API/config/crypto ergonomics (auth cookies, signed video URLs, webhook secrets, admin actions) | Agent `sharp-edges-analyzer` available; complements `audit-context-building` on design-level footguns |
| `trailmark` | Multi-language static code graphs: blast radius, taint, privilege boundaries, entry points, cross-language/FFI links, SQL schema graphs | Mapping call paths, attack surface, taint from input to sensitive sink, audit prioritization | Run `preanalysis()` before handing off; static only — not runtime; feeds `variant-analysis`/audit hunting |
| `supply-chain-risk-auditor` | Dependency supply-chain report from manifests+lockfile via `collect.py`/`render.py` (advisories, abandonment, publisher concentration, install scripts) | Asked to audit dependencies / third-party risk | Never reads dependency source, never installs/builds; npm-only here (`package-lock.json`); needs `gh auth` for full signal |
| `improve-codebase-architecture` | Surfaces deepening opportunities as HTML report + grilling loop; vocabulary: module/interface/depth/seam/adapter | Structural refactors (DASH data loading, learn-room state, admin-action monolith split) | Needs `GLOSSARY.md`/ADRs if present (none in repo — use domain terms from `PROJECT_GRAPH.md` §5); don't propose interfaces until user picks a candidate |

## Combinations that work

- Every task: `project-graph` → verify affected files → task skill → update graph (Workflow C).
- Bug fix: `diagnosing-bugs` (red loop) + `tdd` (seam + regression) → `variant-analysis` (same root cause elsewhere).
- Audit: `audit-context-building` → `trailmark` (graph/taint) → `semgrep` → `sarif-parsing` → `fp-check` per suspect.
- New UI: `frontend-design` (direction) → build → `web-design-guidelines` (compliance) → `agent-browser` or `webapp-testing` (verify in browser).
- React refactor: `vercel-composition-patterns` (shape) + `vercel-react-best-practices` (perf subset) + `improve-codebase-architecture` (if seam is wrong).
- Dependency review: `supply-chain-risk-auditor` alone; don't mix with source-hunting skills.

## Do not load unnecessarily

- Don't load all 19 skills "to be safe" — each pollutes context; pick 1–3 by trigger above.
- `semgrep`/`trailmark`/`supply-chain-risk-auditor` execute scanners/collectors — never for a simple UI copy change or isolated test fix.
- `agent-browser`/`webapp-testing` need a running server/browser — never for static code review or DB-shape questions.
- `frontend-design`/`web-design-guidelines`/React skills — never for API/DB/migration-only tasks.
- `fp-check` without a specific suspected finding; `variant-analysis` without a known bug; `sarif-parsing` without a SARIF file.
- `find-skills` + installs are out of scope for Stage 1 (no installs allowed).
