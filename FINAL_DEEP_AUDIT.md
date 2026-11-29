# Final focused technical audit

Audit scope: current uncommitted changes at base `538cd3c9177b7908df6d051d46d5fe5d3f48e553`. Reviewed only the CP-SAT weighted objective, synthetic benchmark correctness/reproducibility, and rescheduling oracle/tests.

## Findings and fixes

### CP-SAT objective

For `n` tasks with `makespan, start_i ∈ [B,H]`, the complete linear objective has domain lower bound `B·W+n·B` and upper bound `H·W+n·H`, where `W=n(H-B)+1`. Supported boundaries are nonnegative: initial solve uses `B=0`; rescheduling uses the day after an already-validated report date. Thus the lower bound is nonnegative. The weight exceeds the largest possible change in `sum(start_i)`, so reducing makespan by one improves the objective by at least one.

The prior code did not bound the signed 64-bit CP-SAT objective range. An instance with one task of duration 3.1 billion days has a model-domain objective upper bound above `2^63-1`. The solver now checks both complete expression bounds against signed 64-bit limits before constructing a CP-SAT model, and returns `INVALID_INPUT` when unsafe. Negative boundaries are unsupported and rejected. Regressions cover positive/nonzero boundary bounds, upper overflow, and an unsupported negative boundary whose lower bound is below `-2^63`. The normal objective and solver defaults are unchanged for safe inputs.

### Benchmark correctness

- The initial-schedule lower bound is the maximum of member workload and the longest precedence path.
- The reschedule lower bound now uses the report-date boundary computed by `end_of_day_boundary`; its workload bound includes that boundary, and precedence paths release from it. The synthetic generator has no `Done` tasks; this assumption is explicit in the benchmark code/docs.
- Benchmark checks now cover the complete expected task set, durations/interval lengths, precedence, member non-overlap, report boundary, reported finish, and lower-bound consistency.
- Benchmark solves use a single worker and a per-instance fixed seed to improve repeatability. This does not guarantee identical output across machines or OR-Tools versions, especially at wall-clock cutoffs. Raw results carry `solution_sha256` excluding elapsed times. `base_commit_sha`, `working_tree_diff_sha256`, and `benchmark_script_sha256` identify the base revision, tracked working-tree patch, and benchmark code separately; the tracked-diff fingerprint does not include untracked files.
- Recomputed canonical hashes for all 24 saved inputs and all 24 raw schedule outputs; they match the CSV fingerprints. Repeated the stored 100-task FEASIBLE case for both modes; the schedule hashes also matched the recorded values.
- `OPTIMAL` is marked certified; `FEASIBLE` is not. The latest 24 synthetic runs produced **16 `OPTIMAL` and 8 `FEASIBLE`**, with zero invariant violations and zero lower bounds above reported finishes. Repeating the stored 100-task case for both modes in this environment reproduced the same schedule hashes.

### Rescheduling oracle and coverage

The brute-force oracle does not call CP-SAT: it enumerates every task order for each fixed member, adds precedence/resource-order edges, rejects cyclic orders, and computes the earliest finish by a topological longest-path pass. For tiny fixed-assignment, unary-resource/member, integer-duration, non-preemptive DAG instances, this enumerates every feasible resource ordering and yields an exact makespan. Tests compare both initial and rescheduled CP-SAT results to that oracle and assert `OPTIMAL`, full task coverage, precedence, non-overlap, remaining durations, and the report boundary.

The oracle does not cover assignment decisions, WIP/team-capacity constraints, split tasks, or historical `Done` tasks. Existing rescheduling tests cover completed work; a new focused case covers multiple `Doing` tasks assigned to one member.

## Verification

- `uv run --locked python -m unittest discover -s tests` — **144 passed, 0 failed**.
- `uv run --locked python validator.py` — **4 scenarios passed**.
- `uv run --locked python solver.py` — **3 scenarios passed**.
- `uv run --locked python benchmarks/run_benchmarks.py --repetitions 3 --time-limit 2` — 24 rows written; **0 invariant violations**; 16 optimality-certified and 8 feasible, uncertified.
- `CONSTRAINTLENS_TEST_BROWSER=/usr/bin/google-chrome npx --yes node@24 --test` — **74 passed, 0 failed, 0 skipped**.
- `npm run build` — passed.
- `git diff --check` — passed.

## Remaining limitations

- Benchmark workloads are synthetic. Solve times vary by run and hardware; a wall-clock-limited `FEASIBLE` solve may not have identical results on another machine or OR-Tools version, despite fixed seed and one worker. The stored solution hash makes this observable.
- The brute-force oracle is intentionally restricted to small instances and the class listed above; it does not validate the full legacy scheduling model.
- Benchmark runs were made from an uncommitted working tree. The manifest records the base SHA plus diff/script fingerprints, not a commit containing these changes.
