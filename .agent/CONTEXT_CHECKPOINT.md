# Context Checkpoint

## Current State
- **Branch:** `UX-Redesign` (local commits on `UX-Redesign`; never push, merge, rebase, reset, or force-push without explicit user permission).
- **Latest milestone (Hover-to-Target Optical Corner Reticle):** Removed center `OpticalReticle` circle/sheen and added `selector` / `fallbackSelector` per `TourPathOption` (`onboarding.ts`, `App.tsx` `data-tour` anchors) so hovering/focusing any option card glides `.tour-spotlight-ring` onto that exact control with 4-corner optical reticle brackets (`.tour-reticle-corner`) while keeping `.tour-popover` anchored stably under the cursor (verified 2026-12-04: `npm.cmd run build`, **105/105** frontend/Edge tests, **14/14** guide tests).
- **Authoritative docs (do not duplicate here):**
  - [AGENTS.md](../AGENTS.md) — repo rules, stack, and commit guidelines.
  - [.agent/rules/architecture.md](rules/architecture.md) — system architecture, API endpoints, CP-SAT & T4/T5/T7 contracts.
  - [docs/ui-ux-contract.md](../docs/ui-ux-contract.md) — UI labels, 5 states, and UX invariants.

## Completed Milestones (Verified Locally)
- **Hover-to-Target Optical Reticle (`UX-Redesign`, 2026-12-04):** Added option-level `selector`/`fallbackSelector` in `onboarding.ts`, `data-tour` anchors in `App.tsx`, stable `popoverAnchor` + 4-corner `.tour-reticle-corner` lock-on in `OnboardingTour.tsx` & `index.css`, and selector assertions in `onboarding-tour.test.mjs`; verified `npm.cmd run build`, **105/105** Edge/unit tests, and **14/14** guide tests.
- **Transient Optical Focus Ring (`42a9118`, 2026-12-04):** Replaced floating corner lens icon with transient 560ms `OpticalReticle` + `.tour-lens-sheen` (`tour-lens-focus`, fading to `opacity: 0`) alongside 4-panel `.tour-blocker` in `OnboardingTour.tsx` & `index.css`; verified `npm.cmd run build` and **105/105** Edge/unit tests.
- **Animated Inspect-and-Dock Lens (`4c37d6a`, 2026-12-04):** Upgraded tour corner mark to transparent 48px `AnimatedLens` (`tour-lens-inspect` curved sweep, `tour-lens-idle` float, mint glint, `tour-lens-wiggle` on outside clicks) in `OnboardingTour.tsx` & `index.css`; verified `npm.cmd run build` and **105/105** Edge/unit tests.
- **Lens Spotlight & Outside-Click Guard (`bcf0db1`, 2026-12-04):** Added `LensBadge` corner mark, diagonal `.tour-lens-sheen`, `tour-lens-nudge`, and 4-panel `.tour-blocker` cutout in `OnboardingTour.tsx` & `index.css`; verified `npm.cmd run build` and **105/105** Edge/unit tests.
- **3 Tab-Scoped Onboarding Tours (`aa9a59c`, 2026-12-04):** Consolidated onboarding into 3 short 3-step flows (`setup`, `planning`, `recovery`) showing parallel options via `.tour-paths` in `onboarding.ts`, `OnboardingTour.tsx`, `App.tsx`; verified `npm.cmd run build`, **105/105** Edge/unit tests, and **14/14** guide tests.
- **Selective Milestone2 Port (`3e59190`, 2026-12-04):** Ported CP-SAT int64 objective bounds & deterministic benchmark flag (`solver.py`), synthetic `benchmarks/` + exhaustive oracle tests (`test_benchmarks.py`, `test_t9_rescheduling_properties.py`, 4 regressions in `test_t2_scheduling.py` / `test_t4_rescheduling.py`), and relative `/api` deploy setup (`App.tsx`, `vite-env.d.ts`, `vercel.json`, `vite.config.ts`, `index.css` 320px Help guard, Windows-safe `new URL(url, "http://localhost")` in 3 browser tests); verified **148/148** Python tests, `validator.py`, `solver.py`, `npm.cmd run build`, and **105/105** frontend/Edge tests.
- **Brand Identity & Positioning (`aefcbef`, 2026-12-04):** Added `frontend/public/favicon.svg` (`1D v2 · Ngọc`), two-tone `ConstraintLens` topbar branding, responsive subtitle, and Setup hero capability pills; verified Vite build + `dist/favicon.svg`, 105/105 Edge/unit tests, and 14/14 guide tests.
- **Kanban Actionable Filters, Full-Height Drop Lanes & Rescue Doc (`f7a848a` + latest):** Ready/blocked/overdue focus filters (`kanbanFilters.ts`, `ProjectEditor.tsx`), full-height `.kanban-column-lane` drop targets under shorter columns, and `docs/deadline-rescue-proposal.md` for team review.
- **Unified Pastel Filled-Line Icons (`414004e`):** Replaced section/feature/tab icons across the app at balanced `16–22px` sizes (`KanbanSectionIcon` redrawn inside a framed Kanban board; `SetupHubIcon` & `MembersSectionIcon` paths cleaned; `ConstraintFocusStrip` removed).
- **Pastel Workspace Tab Icons (`7fbfd31`):** Added `SetupTabIcon`, `PlanningTabIcon`, and `ProgressTabIcon` with Light/Dark `--tab-icon-*` tokens.
- **Stage 1 Top Bar & Precision Studio Shell (`25617db`):** Moved workspace navigation (`Thiết lập`, `Kế hoạch`, `Tiến độ`), project counts, and `BrandLensMark` into sticky `.project-bar` (`.topbar-primary` + `.topbar-nav-row`), removed `.app-rail` sidebar grid, standardized `--font-mono` / `tabular-nums`, and refreshed `#0b0e14` Dark / `#f6f7fa` Light canvas & Indigo accent tokens.
- **Guide buttons (`04e3196`):** Tinted, larger guide launchers and clearer primary and corrective actions, verified on Edge in both themes at 360 px.
- **Light workspace shell (`69ad746`):** White project header, soft gray sidebar, and indigo active tab. Verified on desktop and mobile in Edge, including switching back to dark mode.
- **Recovery tour acceptance (`db44863`–`04f9611`):** Step 6 spotlights `Chấp nhận lịch` on `Tiếp tục`. A late proposal offers plan adjustment or ending the tour with the proposal unapplied. Users can finish without a proposal, and accepting an eligible proposal completes the tour automatically.
- **Recovery tour validation (`2c928b0`, current):** Steps 1, 3 (`report-entries`), and 5 flag unfinished prerequisites and invalid actual finish dates. Fix links focus the relevant Kanban status or progress date field. Steps 1 and 3 stay open while a conflict exists.
- **Setup & Persistence (`21c9986`–`c116848`, current):** Single-CTA Setup Hub (`Thiết lập dự án →`, `Nhập JSON` / `Xuất JSON` inline, summary strip, collapsed test-presets `<details>`), direct header `Dự án mới` button, animated 2-step Setup modal, `localStorage` auto-save, `DateField` quick controls, and 2 Soft-guard spotlight tours (12-step Manual / 11-step AI Setup→Planning + 6-step Recovery with prerequisite warnings, `Xem trước bước sau` preview button, and 1-click fix jumps in `onboarding.ts`, `OnboardingTour.tsx`, `ProgressEditor.tsx`).
- **Planning, Kanban & Progress (`85d35ad`–`f8ce7e3`, current):** Inline table edits (name/duration/category/deps/assignee), full-card Kanban drag on a tonal recessed dot-grid surface (`#dce2ec` Light / `#090c11` Dark) with status-colored columns (`To Do` slate / `Doing` blue / `Done` emerald), card left accent bars, tinted category pills, circular member avatars, explicit 1-click Done/Doing quick-fill, sticky proposal actions, split `ApplicationGuide` vs. `RecoveryAssistant` side drawer with `TL;DR`.
- **AI Planning & BYOK (`3e9a017`, `0ef014f`, `fe77552`):** `/api/ai/status`, flexible dotenv, Zero-Server-Knowledge direct-browser BYOK (`byokGemini.ts`, React memory only, Gemini 3.x models only).
- **UI Polish & Light/Dark Theme (`04f10ab`, `dc1ad90`, `abab23e`):** Header `Tệp dự án` dropdown, `?tab=` URL sync, WCAG touch targets/a11y polish, Light/Dark toggle with `document.startViewTransition` circular reveal & anti-FOUC script in `frontend/index.html`, and refined editorial Light Mode (`#eef0f4` canvas, `#f3f4f6` Gantt lanes, white `#ffffff` cards with `1.5px` colored member borders, `#18181b` primary CTAs, elevated white segmented controls).
- **Gantt & Comparison Redesign (`6dbf300`–`abab23e`):** Schedule & comparison cards (`data-tone="0..5"`, click-to-inspect detail card, dependency chain highlighting, day-interval zoom, 1-day Today band + edge-clamped flags), horizontal card breathing insets (`4px`/`3px`) separating bars from vertical day dividers, and synced `[ So sánh trước/sau | Xem lịch mới ]` toggle in `PlanComparison`.

## Verified Commands & Baseline (Windows PowerShell 5.1)
- **Frontend build:** `cd frontend; npm.cmd run build` — **PASS**. Clean `npm ci` and build also passed in a temporary copy because the running Windows dev server had locked binaries in the worktree.
- **Frontend test suite (Node 24 + Edge):**
  `cd frontend; $env:CONSTRAINTLENS_TEST_BROWSER = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"; node --test --test-concurrency=1` — **105/105 PASS**.
- **Backend guide contract tests:** `.venv\Scripts\python.exe -m unittest tests/test_application_guide.py` — **14/14 PASS**.
- **Full backend suite:** `.venv\Scripts\python.exe -m unittest discover -s tests` — **148/148 PASS** (plus `validator.py` 4/4 & `solver.py` 3/3; restore `.venv` via `uv sync --locked` if missing).

## Key Technical Pitfalls & Guardrails
- **Shell:** Windows PowerShell 5.1 — use `;` with `$LASTEXITCODE` (never `&&`), use `npm.cmd`, and use `Select-String` (`rg` is not installed).
- **Tailwind v3 CSS purge:** Never rely on dynamic class names like `member-tone-${n}` inside `@layer components`; keep `[data-tone="0..5"]` and `[data-relation="..."]` rules **outside** `@layer components` in `frontend/src/index.css`.
- **Gantt row height specificity:** `.gantt-lane.gantt-lane-card` (`4.625rem`) and `.gantt-lane.gantt-lane-swim` (`3.875rem`) must appear **after** `.gantt-lane` in `frontend/src/index.css` so schedule cards do not overlap adjacent rows.
- **Guide/UI contract tests:** `tests/test_application_guide.py` asserts exact UI labels in React TSX and exact sentence indices (`update-progress:4` contains `"lịch đang áp dụng"`, `reschedule:1` contains `"Đề xuất lịch mới"`).
- **Secrets/BYOK:** Never persist BYOK API keys to `localStorage`, JSON exports, logs, or server payloads; never stage `.env`.

## Open / Next
- **Stage 3 (Planned next upon user approval):** Align Setup tables, Setup 2-step modal, Progress editor, and PlanComparison to Precision Studio borders & monospace tokens.
- **Browser mock URLs on Windows:** In `frontend/tests/*-browser.test.mjs`, resolve fetch URLs with `new URL(url, "http://localhost")` instead of `window.location.href` (Windows `file:///C:/...` prepends `/C:` to relative paths).
- Update this checkpoint in-place (`<= 120` lines) at the end of verified milestones.
- Sync `.agent/rules/architecture.md` if core architecture changes.
- Push/PR commits only upon explicit user request.
