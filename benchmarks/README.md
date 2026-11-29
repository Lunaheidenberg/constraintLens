# Synthetic solver benchmarks

Run from the repository root:

```bash
uv run --locked python benchmarks/run_benchmarks.py --repetitions 3 --time-limit 2
```

The generator uses fixed Python `random.Random` seeds and creates precedence DAGs by only drawing dependencies from earlier tasks. Durations are 1–8 days; assignments are fixed among 3, 5, or 10 members. The dynamic-rescheduling snapshots include randomly selected root tasks in `Doing` with a positive remaining duration; all others are `To Do`. These are synthetic diagnostic workloads, not real project data.

The default matrix covers 10/3, 20/5, 50/5, and 100/10 task/member counts, with three repetitions per size. Both initial member scheduling and dynamic rescheduling are measured. Benchmark calls use one CP-SAT worker and a fixed per-instance seed. This improves repeatability, but does not guarantee identical schedules across machines or OR-Tools versions; wall-clock-limited `FEASIBLE` results can vary. `solution_sha256` fingerprints the recorded schedule without timing fields. Solve and wall times naturally vary. The recorded lower bound is the maximum of assigned-member workload and precedence-path finish; for rescheduling, member workload starts at the replanning boundary and precedence paths start there as well. A valid lower bound can be lower than the final optimum. `OPTIMAL` certifies the CP-SAT objective; `FEASIBLE` is not an optimality certificate.

`results/summary.csv` contains one row per solve. Each row has a matching raw result JSON file and an input JSON file in `results/instances/`. In addition to each row's canonical input and schedule hashes, the manifest's `artifact_sha256` maps every saved input, raw result, and the summary CSV to its exact file-byte SHA-256. `supporting_file_sha256` fingerprints the benchmark documentation, tests, solver/model/calendar source, and dependency lock/config files; `benchmark_script_sha256` fingerprints the harness itself. The manifest does not hash itself, avoiding a self-referential digest.

The manifest also separates three revision identifiers: `base_commit_sha` is the repository HEAD underneath the run; `working_tree_diff_sha256` hashes tracked changes from that base; `benchmark_script_sha256` hashes the benchmark script. The base SHA is not a commit of uncommitted working-tree changes, and the working-tree hash does not include untracked files. Runtime metadata records OR-Tools/Python versions and the machine. Transient Python bytecode caches are not benchmark inputs or results and are excluded. If you change the benchmark or tracked solver source, rerun it before using the numbers.
