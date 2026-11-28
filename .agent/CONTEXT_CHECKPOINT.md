# Context Checkpoint

## Current State
- **Branch:** `main` (local commits ahead of `origin/main`; never push, merge, rebase, reset, or force-push without explicit user permission).
- **Latest milestone:** Production 2-tour multi-path walkthrough (Setup→Planning 5-step + Recovery 4-step, verified 2026-11-29).
- **Authoritative docs (do not duplicate here):**
  - [AGENTS.md](../AGENTS.md) — repo rules, stack, and commit guidelines.
  - [.agent/rules/architecture.md](rules/architecture.md) — system architecture, API endpoints, CP-SAT & T4/T5/T7 contracts.
  - [docs/ui-ux-contract.md](../docs/ui-ux-contract.md) — UI labels, 5 states, and UX invariants.

## Completed Milestones (Verified Locally)
- **Setup & Persistence (`21c9986`, `a863b8b`, `6544842`, `8e11362`, current):** Collapsible Quick Start card, `localStorage` auto-save, JSON export/import (`projectStorage.ts`), unified ready-demo + server preset selector, `DateField` quick controls (`Hôm nay`, clear, month/year pickers), direct start/deadline editing in Planning, plus 2 production-safe interactive spotlight tours (`onboarding.ts`, `OnboardingTour.tsx`, `constraintlens.onboarding.v1` & `constraintlens.onboarding.recovery.v1`): 5-step Setup→Planning (Manual vs. AI paths, pauses on modals) and 4-step Progress/Recovery (Kanban vs. Table paths).
- **Planning, Kanban & Progress (`85d35ad`–`08f1fa1`):** Inline table edits (name/duration/category/deps/assignee), full-card Kanban drag with prerequisite hover tooltips, explicit 1-click Done/Doing quick-fill (never auto-assigning `actual_finish_date`), sticky proposal actions, split `ApplicationGuide` vs. `RecoveryAssistant` side drawer with `TL;DR`.
- **AI Planning & BYOK (`3e9a017`, `0ef014f`, `fe77552`):** `/api/ai/status`, flexible dotenv, Zero-Server-Knowledge direct-browser BYOK (`byokGemini.ts`, React memory only, Gemini 3.x models only).
- **UI Polish & Light/Dark Theme (`04f10ab`, `dc1ad90`):** Header `Tệp dự án` dropdown, `?tab=` URL sync, WCAG touch targets/a11y polish, Light/Dark toggle with `document.startViewTransition` circular reveal & anti-FOUC script in `frontend/index.html`.
- **Gantt & Comparison Redesign (`6dbf300`, `0b3e3b5`, `9f8c8fa`, `d636f62`, `608e6cd`, `8b144c4`, `252e9b2`):** Editorial pastel schedule cards (`56px`), member tones (`data-tone="0..5"`), click-to-inspect detail card, dependency chain highlighting, selectable day-interval zoom (`Tự động`, `1 ngày`, `2 ngày`, `Tuần`), subtle 1-day Today band behind cards + left/right-clamped axis flags (`Hôm nay`, `Hạn DD/MM`, `Lập lại DD/MM`), synced `ComparisonTimeline` member cards + `[ So sánh trước/sau | Xem lịch mới ]` toggle in `PlanComparison`.

## Verified Commands & Baseline (Windows PowerShell 5.1)
- **Frontend build:** `cd frontend; npm.cmd run build` — **PASS**.
- **Frontend test suite (Node 24 + Edge):**
  `cd frontend; $env:CONSTRAINTLENS_TEST_BROWSER = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"; node --test --test-concurrency=1` — **96/96 PASS**.
- **Backend guide contract tests:** `.venv\Scripts\python.exe -m unittest tests/test_application_guide.py` — **14/14 PASS**.
- **Full backend suite:** `.venv\Scripts\python.exe -m unittest discover -s tests` — **140/140 PASS** (at `271aefb`; no Python backend changes since; restore `.venv` via `uv sync --locked` if missing).

## Key Technical Pitfalls & Guardrails
- **Shell:** Windows PowerShell 5.1 — use `;` with `$LASTEXITCODE` (never `&&`), use `npm.cmd`, and use `Select-String` (`rg` is not installed).
- **Tailwind v3 CSS purge:** Never rely on dynamic class names like `member-tone-${n}` inside `@layer components`; keep `[data-tone="0..5"]` and `[data-relation="..."]` rules **outside** `@layer components` in `frontend/src/index.css`.
- **Gantt row height specificity:** `.gantt-lane.gantt-lane-card` (`4.625rem`) and `.gantt-lane.gantt-lane-swim` (`3.875rem`) must appear **after** `.gantt-lane` in `frontend/src/index.css` so schedule cards do not overlap adjacent rows.
- **Guide/UI contract tests:** `tests/test_application_guide.py` asserts exact UI labels in React TSX and exact sentence indices (`update-progress:4` contains `"lịch đang áp dụng"`, `reschedule:1` contains `"Đề xuất lịch mới"`).
- **Secrets/BYOK:** Never persist BYOK API keys to `localStorage`, JSON exports, logs, or server payloads; never stage `.env`.

## Open / Next
- Update this checkpoint in-place (`<= 120` lines) at the end of verified milestones.
- Sync `.agent/rules/architecture.md` if core architecture changes.
- Push/PR local `main` commits only upon explicit user request.
