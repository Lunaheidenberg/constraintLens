# Context Checkpoint

## Current State
- **Branch:** `UX-Redesign` (local commits on `UX-Redesign`; never push, merge, rebase, reset, or force-push without explicit user permission).
- **Latest milestone:** Upgraded Kanban board with status-colored columns (`To Do`/`Doing`/`Done`), left-striped cards, tinted category pills, circular member initial avatars, and a persisted 4-backdrop switcher (`dots`, `mist`, `lens`, `plain`) (verified 2026-12-02).
- **Authoritative docs (do not duplicate here):**
  - [AGENTS.md](../AGENTS.md) — repo rules, stack, and commit guidelines.
  - [.agent/rules/architecture.md](rules/architecture.md) — system architecture, API endpoints, CP-SAT & T4/T5/T7 contracts.
  - [docs/ui-ux-contract.md](../docs/ui-ux-contract.md) — UI labels, 5 states, and UX invariants.

## Completed Milestones (Verified Locally)
- **Guide buttons (`04e3196`):** Tinted, larger guide launchers and clearer primary and corrective actions, verified on Edge in both themes at 360 px.
- **Light workspace shell (`69ad746`):** White project header, soft gray sidebar, and indigo active tab. Verified on desktop and mobile in Edge, including switching back to dark mode.
- **Recovery tour acceptance (`db44863`–`04f9611`):** Step 6 spotlights `Chấp nhận lịch` on `Tiếp tục`. A late proposal offers plan adjustment or ending the tour with the proposal unapplied. Users can finish without a proposal, and accepting an eligible proposal completes the tour automatically.
- **Recovery tour validation (`2c928b0`, current):** Steps 1, 3 (`report-entries`), and 5 flag unfinished prerequisites and invalid actual finish dates. Fix links focus the relevant Kanban status or progress date field. Steps 1 and 3 stay open while a conflict exists.
- **Setup & Persistence (`21c9986`–`c116848`, current):** Single-CTA Setup Hub (`Thiết lập dự án →`, `Nhập JSON` / `Xuất JSON` inline, summary strip, collapsed test-presets `<details>`), direct header `Dự án mới` button, animated 2-step Setup modal, `localStorage` auto-save, `DateField` quick controls, and 2 Soft-guard spotlight tours (12-step Manual / 11-step AI Setup→Planning + 6-step Recovery with prerequisite warnings, `Xem trước bước sau` preview button, and 1-click fix jumps in `onboarding.ts`, `OnboardingTour.tsx`, `ProgressEditor.tsx`).
- **Planning, Kanban & Progress (`85d35ad`–`08f1fa1`, current):** Inline table edits (name/duration/category/deps/assignee), full-card Kanban drag with status-colored columns (`To Do` slate / `Doing` blue / `Done` emerald), card left accent bars, tinted category pills, circular member avatars, 4 persisted board backdrops (`dots`/`mist`/`lens`/`plain` in `projectStorage.ts`), explicit 1-click Done/Doing quick-fill (never auto-assigning `actual_finish_date`), sticky proposal actions, split `ApplicationGuide` vs. `RecoveryAssistant` side drawer with `TL;DR`.
- **AI Planning & BYOK (`3e9a017`, `0ef014f`, `fe77552`):** `/api/ai/status`, flexible dotenv, Zero-Server-Knowledge direct-browser BYOK (`byokGemini.ts`, React memory only, Gemini 3.x models only).
- **UI Polish & Light/Dark Theme (`04f10ab`, `dc1ad90`, `abab23e`):** Header `Tệp dự án` dropdown, `?tab=` URL sync, WCAG touch targets/a11y polish, Light/Dark toggle with `document.startViewTransition` circular reveal & anti-FOUC script in `frontend/index.html`, and refined editorial Light Mode (`#eef0f4` canvas, `#f3f4f6` Gantt lanes, white `#ffffff` cards with `1.5px` colored member borders, `#18181b` primary CTAs, elevated white segmented controls).
- **Gantt & Comparison Redesign (`6dbf300`–`abab23e`):** Schedule & comparison cards (`data-tone="0..5"`, click-to-inspect detail card, dependency chain highlighting, day-interval zoom, 1-day Today band + edge-clamped flags), horizontal card breathing insets (`4px`/`3px`) separating bars from vertical day dividers, and synced `[ So sánh trước/sau | Xem lịch mới ]` toggle in `PlanComparison`.

## Verified Commands & Baseline (Windows PowerShell 5.1)
- **Frontend build:** `cd frontend; npm.cmd run build` — **PASS**. Clean `npm ci` and build also passed in a temporary copy because the running Windows dev server had locked binaries in the worktree.
- **Frontend test suite (Node 24 + Edge):**
  `cd frontend; $env:CONSTRAINTLENS_TEST_BROWSER = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"; node --test --test-concurrency=1` — **103/103 PASS**.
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
