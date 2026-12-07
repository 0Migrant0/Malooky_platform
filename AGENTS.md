# AGENTS.md — Malooky

## Project

Malooky — Arabic calligraffiti learning platform. Next.js 15 App Router + React 19 + TypeScript + Supabase (Postgres/Auth/Storage) + Stripe + Bunny Stream. RTL Arabic-first, trilingual site (ar/en/zh). See `PROJECT_GRAPH.md` for the source-verified map and `PROJECT_SKILLS.md` for skill selection.

## Safety (always)

- Do not modify application source, database schemas/data, migrations, or seeders unless the task explicitly asks.
- Do not run migrations or seeders against a live database without explicit authorization.
- Do not install dependencies, change env vars/credentials, or reset/clean/stash/discard Git changes unless asked.
- Never write secret values into docs, source, or chat. Env names only.
- `npm run test:e2e` writes/deletes live staging data — staging only, never production.

## Project Graph workflow (every future task)

1. Read `PROJECT_GRAPH.md` first.
2. Identify the relevant architecture sections (§3 frontend, §4 API, §5 model, §6 workflows, §7 auth, §8 integrations).
3. Inspect the actual affected source files and their immediate dependencies (graph is a navigation aid, not proof).
4. Verify the graph matches the current code in the touched area; correct it if stale and note the correction.
5. After architectural changes (routes, pages, services, models, migrations, integrations, tests), update only the affected graph sections and record added/removed/changed edges.
6. For isolated tasks, do not rescan the whole repo — expand only along relevant edges.
7. For cross-layer changes or a stale graph, perform broader discovery per `.agents/skills/project-graph/SKILL.md` Workflow B.
8. Select skills via `PROJECT_SKILLS.md` (default: `project-graph`; add `tdd`/`diagnosing-bugs` for fixes, security skills for audits, frontend/React skills only where UI/React is involved).
