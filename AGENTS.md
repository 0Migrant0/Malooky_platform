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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
