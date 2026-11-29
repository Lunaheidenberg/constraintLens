"""Reproducible synthetic CP-SAT and rescheduling benchmarks.

Examples:
  uv run --locked python benchmarks/run_benchmarks.py --repetitions 3 --time-limit 2

Each run stores its exact input instance plus raw JSON and a flat CSV summary.
These generated cases are diagnostic synthetic data, not real project workloads.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import platform
import random
import subprocess
import sys
import time
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import ortools

from models import KanbanConfig, ProgressSnapshot, ProjectMember, SchedulingIR, Task
from project_calendar import ProjectCalendar, end_of_day_boundary
from solver import reschedule_project, solve_schedule


SIZES = ((10, 3), (20, 5), (50, 5), (100, 10))
AS_OF = date(2026, 1, 1)
SUPPORTING_FILES = (
    "benchmarks/README.md",
    "tests/test_benchmarks.py",
    "solver.py",
    "models.py",
    "project_calendar.py",
    "pyproject.toml",
    "uv.lock",
)


def file_sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git_sha() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True, stderr=subprocess.DEVNULL
        ).strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def working_tree_hash() -> str:
    """Fingerprint tracked edits in addition to the baseline commit SHA."""
    try:
        diff = subprocess.check_output(["git", "diff", "--binary", "HEAD"], cwd=ROOT)
        return hashlib.sha256(diff).hexdigest()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def cpu_description() -> str:
    """Return a stable human-readable CPU model when Linux exposes one."""
    try:
        for line in Path("/proc/cpuinfo").read_text(encoding="utf-8").splitlines():
            if line.lower().startswith(("model name", "hardware")):
                return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def make_instance(task_count: int, member_count: int, seed: int) -> tuple[SchedulingIR, ProgressSnapshot]:
    rng = random.Random(seed)
    member_ids = [f"M{i + 1}" for i in range(member_count)]
    members = [ProjectMember(id=member_id, name=f"Member {i + 1}") for i, member_id in enumerate(member_ids)]
    tasks: list[Task] = []
    for i in range(task_count):
        # Random topological dependencies (at most three) keep generation acyclic by construction.
        candidates = list(range(max(0, i - 8), i))
        rng.shuffle(candidates)
        dependencies = sorted(f"T{j + 1}" for j in candidates[: rng.randint(0, min(3, len(candidates)))])
        status = "Doing" if not dependencies and rng.random() < 0.2 else "To Do"
        tasks.append(Task(
            id=f"T{i + 1}", name=f"Synthetic task {i + 1}", duration=rng.randint(1, 8),
            dependencies=dependencies, kanban_stage="Work", assignee_id=rng.choice(member_ids), status=status,
        ))
    ir = SchedulingIR(
        project_name=f"Synthetic benchmark {task_count}/{member_count}/{seed}",
        team_capacity=member_count,
        kanban_config=KanbanConfig(stages=["Work"], wip_limits={"Work": member_count}),
        members=members, tasks=tasks,
    )
    progress = {
        task.id: {"remaining_duration": rng.randint(1, task.duration)}
        for task in tasks if task.status == "Doing"
    }
    return ir, ProgressSnapshot(progress_as_of_date=AS_OF, task_progress=progress)


def instance_hash(ir: SchedulingIR, progress: ProgressSnapshot) -> str:
    payload = json.dumps({"ir": ir.model_dump(mode="json"), "progress": progress.model_dump(mode="json")},
                         sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode()).hexdigest()


def solution_hash(result: object, mode: str) -> str:
    """Fingerprint the deterministic schedule while excluding elapsed timings."""
    tasks = sorted(
        (task.model_dump(mode="json") for task in result.scheduled_tasks),
        key=lambda task: task["id"],
    )
    payload = {
        "status": result.status,
        "finish": result.makespan if mode == "initial" else result.project_finish_day_exclusive,
        "scheduled_tasks": tasks,
    }
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(encoded.encode()).hexdigest()


def objective_lower_bound(
    ir: SchedulingIR, mode: str, progress: ProgressSnapshot, *, boundary: int = 0,
) -> int:
    """Valid makespan lower bound from member workload and precedence paths."""
    tasks = {task.id: task for task in ir.tasks}
    if mode == "initial":
        durations = {task.id: task.duration for task in ir.tasks}
        release = {task.id: 0 for task in ir.tasks}
    else:
        durations = {
            task.id: (progress.task_progress[task.id].remaining_duration
                      if task.status == "Doing" else task.duration)
            for task in ir.tasks if task.status != "Done"
        }
        # The synthetic benchmark currently generates no Done tasks.
        release = {task_id: boundary for task_id in durations}
    loads: dict[str, int] = {}
    finish: dict[str, int] = {}
    for task in ir.tasks:
        if task.id not in durations:
            continue
        loads[task.assignee_id] = loads.get(task.assignee_id, 0) + durations[task.id]
        start = max([release[task.id], *(finish[dep] for dep in task.dependencies if dep in finish)])
        finish[task.id] = start + durations[task.id]
    workload_lb = max(loads.values(), default=0) + (boundary if mode == "reschedule" else 0)
    return max(workload_lb, max(finish.values(), default=0))


def run(repetitions: int, time_limit: float, seed: int, output_dir: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    instances_dir = output_dir / "instances"
    instances_dir.mkdir(exist_ok=True)
    commit = git_sha()
    diff_hash = working_tree_hash()
    script_hash = file_sha256(Path(__file__))
    rows: list[dict[str, object]] = []
    for task_count, member_count in SIZES:
        for repetition in range(repetitions):
            case_seed = seed + task_count * 1000 + repetition
            ir, progress = make_instance(task_count, member_count, case_seed)
            digest = instance_hash(ir, progress)
            case_id = f"n{task_count}_m{member_count}_seed{case_seed}"
            instance = {"ir": ir.model_dump(mode="json"), "progress": progress.model_dump(mode="json")}
            (instances_dir / f"{case_id}.json").write_text(json.dumps(instance, indent=2) + "\n", encoding="utf-8")
            calendar = ProjectCalendar(project_start_date=AS_OF - timedelta(days=1))
            boundary = end_of_day_boundary(calendar.project_start_date, progress.progress_as_of_date)
            for mode in ("initial", "reschedule"):
                started = time.perf_counter()
                result = (
                    solve_schedule(ir, time_limit, scheduling_mode="member", deterministic_search=True,
                                   random_seed=case_seed)
                    if mode == "initial" else
                    reschedule_project(ir, calendar, progress, time_limit, deterministic_search=True,
                                       random_seed=case_seed)
                )
                wall_ms = round((time.perf_counter() - started) * 1000, 3)
                scheduled = result.scheduled_tasks
                violations: list[str] = []
                expected_ids = {
                    task.id for task in ir.tasks
                    if mode == "initial" or task.status != "Done"
                }
                input_tasks = {task.id: task for task in ir.tasks}
                scheduled_ids = [task.id for task in scheduled]
                if len(scheduled_ids) != len(set(scheduled_ids)) or set(scheduled_ids) != expected_ids:
                    violations.append("scheduled_task_set_mismatch")
                by_id = {task.id: task for task in scheduled}
                for task in scheduled:
                    input_task = input_tasks[task.id]
                    expected_duration = (
                        progress.task_progress[task.id].remaining_duration
                        if mode == "reschedule" and input_task.status == "Doing"
                        else input_task.duration
                    )
                    if task.duration != expected_duration or task.end_day - task.start_day != task.duration:
                        violations.append(f"{task.id}:duration_mismatch")
                    if mode == "reschedule" and task.start_day < boundary:
                        violations.append(f"{task.id}:before_boundary")
                    for dep in task.dependencies:
                        parent = by_id.get(dep)
                        if parent and task.start_day < parent.end_day:
                            violations.append(f"{task.id}:precedence:{dep}")
                for member in {task.assignee_id for task in scheduled}:
                    intervals = sorted((task.start_day, task.end_day, task.id) for task in scheduled if task.assignee_id == member)
                    for previous, current in zip(intervals, intervals[1:]):
                        if previous[1] > current[0]:
                            violations.append(f"{previous[2]}:overlap:{current[2]}")
                finish_value = result.makespan if mode == "initial" else result.project_finish_day_exclusive
                if finish_value is not None:
                    observed_finish = max((task.end_day for task in scheduled), default=boundary if mode == "reschedule" else 0)
                    if observed_finish != finish_value:
                        violations.append("project_finish_mismatch")
                    lower_bound = objective_lower_bound(ir, mode, progress, boundary=boundary)
                    if lower_bound > finish_value:
                        violations.append("lower_bound_exceeds_result")
                else:
                    lower_bound = objective_lower_bound(ir, mode, progress, boundary=boundary)
                row: dict[str, object] = {
                    "case_id": case_id, "instance_sha256": digest, "mode": mode,
                    "task_count": task_count, "member_count": member_count, "seed": case_seed,
                    "repetition": repetition + 1, "time_limit_sec": time_limit,
                    "deterministic_solver": True, "solver_num_search_workers": 1,
                    "solver_random_seed": case_seed,
                    "status": result.status, "makespan_or_finish_day": finish_value,
                    "solve_time_ms": result.solve_time_ms, "wall_time_ms": wall_ms,
                    "scheduled_task_count": len(scheduled), "invariant_violations": ";".join(violations),
                    "base_commit_sha": commit, "ortools_version": ortools.__version__,
                    "working_tree_diff_sha256": diff_hash,
                    "benchmark_script_sha256": script_hash,
                    "python_version": sys.version.split()[0], "platform": platform.platform(),
                    "cpu": cpu_description(),
                    "lower_bound": lower_bound,
                    "optimality_certified": result.status == "OPTIMAL",
                    "solution_sha256": solution_hash(result, mode),
                }
                rows.append(row)
                raw_path = output_dir / f"{case_id}_{mode}.json"
                raw_path.write_text(json.dumps({"metadata": row, "result": result.model_dump(mode="json")}, indent=2) + "\n", encoding="utf-8")
    csv_path = output_dir / "summary.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    result_files = sorted(output_dir.glob("n*_*.json"))
    input_files = sorted(instances_dir.glob("*.json"))
    artifact_files = [csv_path, *input_files, *result_files]
    manifest = {
        "synthetic_data": True, "seed_base": seed, "repetitions": repetitions,
        "time_limit_sec": time_limit, "base_commit_sha": commit, "ortools_version": ortools.__version__,
        "deterministic_solver": True, "solver_num_search_workers": 1,
        "working_tree_diff_sha256": diff_hash, "benchmark_script_sha256": script_hash,
        "artifact_sha256": {
            str(path.relative_to(output_dir)): file_sha256(path) for path in artifact_files
        },
        "supporting_file_sha256": {
            path: file_sha256(ROOT / path) for path in SUPPORTING_FILES
        },
        "python_version": sys.version.split()[0], "platform": platform.platform(),
        "cpu": cpu_description(), "sizes": SIZES,
        "case_count": len(rows), "raw_output": "one JSON file per run",
    }
    (output_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(rows)} rows to {csv_path}")
    print(f"Base commit {commit}; synthetic inputs are in {instances_dir}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repetitions", type=int, default=3)
    parser.add_argument("--time-limit", type=float, default=2.0)
    parser.add_argument("--seed", type=int, default=20261129)
    parser.add_argument("--output", type=Path, default=ROOT / "benchmarks" / "results")
    args = parser.parse_args()
    if args.repetitions < 1 or args.time_limit <= 0:
        parser.error("repetitions and time-limit must be positive")
    run(args.repetitions, args.time_limit, args.seed, args.output)


if __name__ == "__main__":
    main()
