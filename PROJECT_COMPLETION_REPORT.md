# ConstraintLens technical completion report

Date: 2026-11-29
Repository: `constraintLens`
Branch: `milestone2`
Base commit: `538cd3c9177b7908df6d051d46d5fe5d3f48e553`
Working tree: modified locally; no commit created and no remote changes made.

## Audit findings

- The scheduling core uses Google OR-Tools CP-SAT interval variables, finish-to-start precedence, member `AddNoOverlap`, a bounded solve time, and a weighted objective that prioritizes makespan before total start time. The final audit added a signed-64-bit domain bound so unsafe objectives return `INVALID_INPUT` before model creation. Solver statuses remain distinct (`OPTIMAL`, `FEASIBLE`, `INFEASIBLE`, `UNKNOWN`, `MODEL_INVALID`, and `INVALID_INPUT`).
- Dynamic rescheduling validates the progress snapshot first, fixes completed work as dated history, uses remaining duration for `Doing` and original duration for `To Do`, schedules from the day after the report date, and preserves dependencies and per-member capacity. Existing tests confirm that `Doing` tasks can move while the schedule is re-optimized; that policy was preserved.
- Gemini calls are bounded and provider responses are validated. Existing Gemini tests use mocks. No live Gemini API call was made, so the report makes no claim about live credentials or provider availability.
- React used an absolute `http://localhost:8000` base URL, bypassing the Vite `/api` proxy and preventing relative API routing in same-origin deployments. The README and architecture notes now describe the implemented routing.
- A production browser check found that the help dialog overflowed horizontally at 320px. The grid/form children now allow shrinking, and the browser regression passes.
- The final audit found and fixed objective overflow risk; no incorrect solver status interpretation or rescheduling invariant failure remained after regression coverage.

## Changes made

- Switched the React API base to relative `/api` by default with optional build-time `VITE_API_BASE_URL`; removed the misleading fixed-port connection error.
- Added Vite client type declarations for `import.meta.env`.
- Fixed narrow-screen help dialog overflow and updated browser mocks to resolve relative URLs.
- Added deterministic synthetic CP-SAT and dynamic rescheduling benchmarks, lower-bound and invariant reporting, exact input snapshots, per-run raw JSON, CSV, environment metadata, and benchmark documentation. The final audit derives reschedule bounds from the computed boundary, fingerprints schedules separately from elapsed timing, and labels the commit SHA as the base commit when working-tree changes are present.
- Added tests for benchmark seed reproducibility and lower-bound validity.
- Added a mathematical weight-bound regression and an overflow regression proving oversized objectives are rejected before CP-SAT model construction.
- Added a bounded exhaustive oracle test for fixed-assignment non-preemptive DAG schedules. It compares initial and revised CP-SAT finishes, asserts `OPTIMAL`, and checks precedence, resource, report-boundary, and remaining-duration invariants. Its supported problem class and exclusions are documented in the test module.
- Added benchmark-only single-worker/fixed-seed solver settings; normal application defaults remain unchanged.
- Added a focused regression for multiple `Doing` tasks on one member, verifying remaining durations and non-overlap.
- Expanded the README with local setup, verification, API base configuration, and benchmark commands; updated the architecture description.

## Verification

| Command | Result |
|---|---|
| `uv run --locked python -m unittest discover -s tests` | **144 passed, 0 failed** |
| `uv run --locked python validator.py` | **4 validation scenarios passed** |
| `uv run --locked python solver.py` | **3 solver scenarios passed** |
| `npx --yes node@24 --test` | **71 passed, 0 failed, 3 browser cases skipped** when browser mode is not enabled |
| `CONSTRAINTLENS_TEST_BROWSER=/usr/bin/google-chrome npx --yes node@24 --test` | **74 passed, 0 failed, 0 skipped**, including production UI browser checks |
| `npm run build` | **Passed**; TypeScript and Vite production build completed |
| `git diff --check` | **Passed** |

The first browser run exposed the mobile overflow; after the CSS fix, the full browser suite passed. The three browser tests are conditionally skipped by the normal Node test command and were separately run successfully with Chrome.

## Synthetic benchmark

Reproduced with:

```bash
uv run --locked python benchmarks/run_benchmarks.py --repetitions 3 --time-limit 2
```

The benchmark creates deterministic synthetic DAG inputs and progress snapshots at 10/3, 20/5, 50/5, and 100/10 task/member sizes. Both initial scheduling and rescheduling were run three times per size, for **24 total solves**. There were 16 `OPTIMAL` results and 8 `FEASIBLE` results; the latter are explicitly not marked optimality-certified. There were **zero recorded schedule invariant violations**, and every reported lower bound was no greater than its corresponding finish value. Repeating the 100-task FEASIBLE case for both modes produced the same schedule hashes on the tested host and runtime; this does not guarantee cross-machine or cross-version determinism.

| Tasks / members | Initial statuses / mean time | Reschedule statuses / mean time |
|---|---:|---:|
| 10 / 3 | 3 OPTIMAL / 2.64 ms | 3 OPTIMAL / 2.36 ms |
| 20 / 5 | 3 OPTIMAL / 3.72 ms | 3 OPTIMAL / 3.42 ms |
| 50 / 5 | 2 OPTIMAL, 1 FEASIBLE / 714.13 ms | 2 OPTIMAL, 1 FEASIBLE / 731.19 ms |
| 100 / 10 | 3 FEASIBLE / 2002.52 ms | 3 FEASIBLE / 2003.66 ms |

These figures describe only generated synthetic instances; they are not evidence of real-world performance. Times vary by run and machine. The full inputs and outputs are saved under `benchmarks/results/`. The manifest distinguishes `base_commit_sha` (repository HEAD beneath the run), `working_tree_diff_sha256` (tracked patch from that base), and `benchmark_script_sha256` (the harness); the base SHA is not a commit of the uncommitted changes.

## Files changed

- `.agent/rules/architecture.md`
- `README.md`
- `PROJECT_COMPLETION_REPORT.md`
- `benchmarks/README.md`
- `benchmarks/run_benchmarks.py`
- `benchmarks/results/manifest.json`, `benchmarks/results/summary.csv`, 24 raw result JSON files, and 12 input JSON files in `benchmarks/results/instances/`
- `solver.py`
- `tests/test_t2_scheduling.py`
- `tests/test_benchmarks.py`
- `tests/test_t4_rescheduling.py`
- `tests/test_t9_rescheduling_properties.py`
- `frontend/src/App.tsx`
- `frontend/src/index.css`
- `frontend/src/vite-env.d.ts`
- `frontend/tests/planning-browser.test.mjs`
- `frontend/tests/recovery-browser.test.mjs`
- `frontend/tests/task-identity-browser.test.mjs`

## Reproduction and remaining limits

See `README.md` for setup and test commands, and `benchmarks/README.md` for benchmark generation details. The working tree is intentionally left uncommitted for review. Live Gemini integration was not exercised; mock tests verify error and response handling, not provider connectivity. Benchmarks are synthetic diagnostics and should not be presented as real project trials.
