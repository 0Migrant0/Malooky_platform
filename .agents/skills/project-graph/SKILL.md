---
name: project-graph
description: Build and maintain a source-verified architecture and dependency graph for this project. Use before project-wide work and at the start of future coding tasks to locate relevant routes, pages, services, models, database relationships, integrations, and tests without rediscovering the entire repository every time.
---

# Project Graph

## Purpose

Maintain a compact, source-verified map of the repository so future work can start from relevant context instead of repeatedly scanning the entire codebase. The graph is a navigation aid, not a substitute for inspecting the actual source files that will be changed.

The canonical graph document is `PROJECT_GRAPH.md` at the project root.

## Non-negotiable rules

1. Read `PROJECT_GRAPH.md` before exploring the repository for a task. If it does not exist, create it using the structure in `references/PROJECT_GRAPH_TEMPLATE.md` if that template is available; otherwise use the required sections below.
2. Treat every graph entry as a claim that needs source evidence: include a repository-relative path and, where useful, a class, function, route name, export, table, or migration name.
3. Verify the specific source files and their immediate dependencies before editing. Never trust the graph as proof that code still behaves as documented.
4. Do not rescan the whole repository for a small, isolated task when the graph is current. Expand discovery only along dependencies relevant to the task.
5. After changing code, update only the affected graph sections and record added, removed, or changed edges.
6. Mark uncertain or unverified facts explicitly. Never invent routes, database relationships, roles, integrations, or test coverage.
7. Do not store secret values, credentials, tokens, OTPs, patient data, private URLs, or real environment values in the graph. Environment-variable names may be listed, but never their values.
8. Respect all project safety instructions, `AGENTS.md`, audit documents, and user approvals. The graph skill does not grant permission to change databases, files, hosting, or production systems.

## When to use

Use this skill:

- At the beginning of a new project task.
- Before a cross-layer change involving frontend, API, services, models, or database.
- After adding/removing routes, pages, models, migrations, services, integrations, or tests.
- When the graph appears stale, contradictory, or incomplete.
- During a full-project audit or onboarding to an unfamiliar repository.

For a trivial isolated question that does not require repository changes, read only the relevant graph section and verify the small set of source files needed.

## Workflow A — Start a task efficiently

1. Read `AGENTS.md` and other root-level project instructions that govern the task. Do not reread every skill; select only relevant skills.
2. Read `PROJECT_GRAPH.md`.
3. Translate the request into affected capabilities, such as a page, route, workflow, model, table, or integration.
4. Follow the graph edges outward only as needed:
   - UI task: route/page → components/hooks/context → API client/service → endpoint → controller/request/service/resource → model/table → tests.
   - API task: route → middleware/guard/policy → controller → request/service → model/table → frontend consumers → tests.
   - Data task: migration/table → model relationships → writers/readers → constraints/indexes → API resources → UI consumers → tests.
   - Integration task: caller/service → configuration key names → queue/job/webhook → external adapter → tests.
5. Open and verify every source file directly involved in the change, plus relevant callers and tests. Use targeted search, not a blanket reread.
6. If the graph is stale in the relevant area, correct it before proceeding and mention that correction in the task notes.
7. State the minimal files and dependencies that appear in scope before implementation when the task is nontrivial.

## Workflow B — Build the graph initially

Perform a deliberate repository discovery once. Exclude generated and vendor content such as `node_modules`, `vendor`, build output, caches, coverage, and `.git` unless a specific question requires them.

Discover and document:

1. Repository structure and application entry points.
2. Frontend route/page map, layouts, shared components, contexts, hooks, state management, and API clients.
3. Backend route map, route groups, middleware, authentication guards, roles, policies, controllers, requests, services, resources, models, and jobs.
4. Database tables, migrations, foreign keys, indexes, and model relationships. Distinguish repository migration definitions from the live/deployed schema; do not query a live DB unless explicitly authorized.
5. Business workflows and data flows, especially patient, clinic, appointment, visit, receipt, report, X-ray, upload, download, archive, and history paths when present.
6. Authentication/session flows and public versus staff authorization boundaries.
7. Integrations, notifications, webhooks, queues, scheduled jobs, storage disks, and environment-variable *names*.
8. Test suites, test runners, browser tooling, build commands, and known coverage gaps.
9. High-risk coupling and side effects: destructive operations, cascades, file writes, outbound notifications, and external calls.

Use targeted commands and source inspection. Do not dump entire files or giant directory trees into the context. Record only useful architecture and evidence.

## Workflow C — Maintain the graph after changes

After each implementation batch:

1. Review the actual Git diff and list changed/new/deleted source files.
2. For each changed route, page, service, model, migration, integration, or test, update its corresponding graph node and edges.
3. Update route-to-page/API-consumer mappings and data-flow mappings where contracts changed.
4. Update database relationship and migration sections only from checked-in migrations or explicitly authorized schema evidence.
5. Mark removed edges as removed; do not leave stale references presented as current.
6. Update the `Last verified` date and `Verification scope` with the exact areas rechecked.
7. Keep unresolved facts in `Open questions / unverified` rather than guessing.
8. Run a consistency pass on the edited graph sections against source paths and symbols.

## Required structure of PROJECT_GRAPH.md

Maintain these sections. Use concise tables and Mermaid diagrams where they materially improve understanding.

### 1. Project identity and verification
- Project name and stack (source-verified).
- Graph last verified date.
- Areas verified in the latest pass.
- Areas not verified and why.

### 2. Repository map and entry points
- Important directories.
- Frontend/backend entry points.
- Runtime/build/test configuration files.
- Generated/vendor directories excluded from routine scans.

### 3. Frontend route and component graph
For each registered route, document:
- Path and route guard/public status.
- Page/component source path.
- Layout and important shared components.
- API client/service calls and endpoint consumers.
- Role or permission-dependent UI (not as a substitute for backend auth).
- Relevant tests and known gaps.

### 4. Backend API and authorization graph
For every registered route/method group, document:
- HTTP method and path (expand resource routes so actual verbs are clear).
- Route name where available.
- Middleware/guard/policy and role requirements.
- Controller and action.
- FormRequest/validation.
- Service and resource/response mapping.
- Tables read/written and side effects.
- Frontend consumers and tests.
- Mark public, staff, patient-grant, webhook, or internal access.

### 5. Domain model and database graph
- Model → table mapping.
- Relationships and foreign keys.
- ON DELETE behavior as declared by checked-in migrations.
- Important indexes and uniqueness constraints.
- Distinguish current code/migration facts from live database facts.
- List migrations in dependency/order groups.

### 6. Business workflow and data-flow diagrams
Document verified end-to-end paths, for example:
- Booking → appointment → status transitions → visit → receipt.
- Patient → reports/X-rays → authenticated download.
- Upload → private disk → metadata row → authorized retrieval.
- Archive/void/version → audit event → history view.
Only include a workflow if the path is supported by actual source. Mark incomplete or untested edges.

### 7. Authentication, roles, and session graph
- Login/token issuance and storage.
- Guards and middleware.
- Existing roles and policies.
- Public patient verification/grant flow if implemented.
- Staff session flow if implemented.
- Logout/revocation/expiry behavior.
- Explicitly distinguish implemented, planned, and unverified behavior.

### 8. Integrations, jobs, storage, and configuration
- External services and adapters.
- Queues, scheduled jobs, webhooks, notification pathways.
- Storage disks and file consumers.
- Environment variable names only, with owning config file and purpose.
- Never include secret values.

### 9. Tests and developer commands
- Backend test locations and safe commands.
- Frontend test locations and build commands.
- Browser/a11y/performance tooling actually available.
- Test DB safety constraints and known gaps.
- Do not list a command as safe until its effects have been inspected.

### 10. High-risk edges and side effects
- Cascading deletes and destructive endpoints.
- Medical file writes/deletes and public paths.
- Mutations that send messages or call external providers.
- Cache/session writes and polling.
- Cross-layer contracts whose mismatch could break workflows.

### 11. Open questions and unverified edges
For each item, include what is unknown, why, and the evidence needed to resolve it.

## Diagram conventions

- Prefer Mermaid `flowchart LR` for cross-layer flows and `erDiagram` only when relationships are verified.
- Keep diagrams focused; split large diagrams by domain.
- Label edges with actual method names, HTTP paths, or relationship names where known.
- Use `dashed` edges or explicit labels for proposed/unverified links.
- Do not use a diagram to imply runtime verification when only static source review was performed.

## Evidence and confidence labels

Use these labels consistently:

- `Verified in source`: directly confirmed in current source/migration files.
- `Verified in isolated test`: exercised against an explicitly isolated test environment.
- `Observed at runtime`: observed during a recorded runtime test; include environment context.
- `Planned`: documented design that is not implemented.
- `Unverified`: insufficient evidence.

Never turn a historical audit finding into a current fact without rechecking the current implementation.

## Output behavior

For a new task, provide a short scope note:
- Graph sections consulted.
- Source files actually inspected.
- Dependencies discovered.
- Whether the graph needed updating.

Do not narrate every search command. Keep the graph useful and concise enough to be read quickly, but detailed enough to navigate the project without a full rediscovery.
