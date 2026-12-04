"""Small exhaustive oracle checks for fixed-assignment, non-preemptive schedules.

The oracle supports only tiny instances with a fixed task-to-member assignment,
one unary resource per member, integer durations, and a precedence DAG. It does
not model legacy WIP/team capacities, task splitting, or assignment decisions.
"""

from datetime import date
from itertools import permutations, product
import random
import unittest

from models import KanbanConfig, ProgressSnapshot, ProjectMember, SchedulingIR, Task
from project_calendar import ProjectCalendar
from solver import reschedule_project, solve_schedule


def brute_force_finish(tasks: list[Task], durations: dict[str, int], boundary: int) -> int:
    """Enumerate member orders, then compute earliest starts for each acyclic order."""
    by_id = {task.id: task for task in tasks}
    members = sorted({task.assignee_id for task in tasks})
    member_orders = [
        list(permutations(task.id for task in tasks if task.assignee_id == member))
        for member in members
    ]
    best: int | None = None

    for orders in product(*member_orders):
        predecessors = {task.id: set(task.dependencies) & by_id.keys() for task in tasks}
        for order in orders:
            for before, after in zip(order, order[1:]):
                predecessors[after].add(before)

        remaining = {task_id: set(parents) for task_id, parents in predecessors.items()}
        finishes: dict[str, int] = {}
        ready = sorted(task_id for task_id, parents in remaining.items() if not parents)
        while ready:
            task_id = ready.pop(0)
            start = max([boundary, *(finishes[parent] for parent in predecessors[task_id])])
            finishes[task_id] = start + durations[task_id]
            for other in remaining:
                if task_id in remaining[other]:
                    remaining[other].remove(task_id)
                    if not remaining[other] and other not in finishes and other not in ready:
                        ready.append(other)
                        ready.sort()
        if len(finishes) == len(tasks):
            finish = max(finishes.values(), default=boundary)
            best = finish if best is None else min(best, finish)

    if best is None:
        raise AssertionError("No feasible member ordering exists for this DAG")
    return best


def make_case(seed: int) -> tuple[SchedulingIR, ProgressSnapshot, dict[str, int]]:
    rng = random.Random(seed)
    members = [ProjectMember(id=f"M{i}", name=f"Member {i}") for i in range(2)]
    tasks: list[Task] = []
    remaining_durations: dict[str, int] = {}
    for index in range(5):
        task_id = f"T{index}"
        candidates = [f"T{parent}" for parent in range(index) if rng.random() < 0.3]
        assignee = rng.choice(members).id
        duration = rng.randint(1, 3)
        doing = not candidates and rng.random() < 0.35
        tasks.append(Task(
            id=task_id, name=f"Task {index}", duration=duration,
            dependencies=candidates, kanban_stage="Work", assignee_id=assignee,
            status="Doing" if doing else "To Do",
        ))
        if doing:
            remaining_durations[task_id] = rng.randint(1, duration)

    ir = SchedulingIR(
        project_name=f"Property case {seed}", team_capacity=2,
        kanban_config=KanbanConfig(stages=["Work"], wip_limits={"Work": 2}),
        members=members, tasks=tasks,
    )
    progress = ProgressSnapshot(
        progress_as_of_date=date(2026, 11, 12),
        task_progress={task_id: {"remaining_duration": duration}
                       for task_id, duration in remaining_durations.items()},
    )
    initial_durations = {task.id: task.duration for task in tasks}
    revised_durations = {
        task.id: remaining_durations.get(task.id, task.duration) for task in tasks
    }
    return ir, progress, {**initial_durations, **{f"revised:{key}": value for key, value in revised_durations.items()}}


class ReschedulingOracleTests(unittest.TestCase):
    def test_cpsat_matches_exhaustive_oracle_and_certifies_optimality(self):
        for seed in range(20261129, 20261139):
            with self.subTest(seed=seed):
                ir, progress, durations = make_case(seed)
                initial = solve_schedule(ir, scheduling_mode="member")
                self.assertEqual(initial.status, "OPTIMAL")
                expected_initial = brute_force_finish(ir.tasks, {
                    task.id: durations[task.id] for task in ir.tasks
                }, boundary=0)
                self.assertEqual(initial.makespan, expected_initial)

                # The report closes day 0; unfinished work starts on day 1.
                calendar = ProjectCalendar(project_start_date=date(2026, 11, 12))
                revised = reschedule_project(ir, calendar, progress)
                self.assertEqual(revised.status, "OPTIMAL")
                self.assertEqual(revised.replanning_start_day, 1)
                revised_tasks = [task for task in ir.tasks if task.status != "Done"]
                revised_lengths = {
                    task.id: durations[f"revised:{task.id}"] for task in revised_tasks
                }
                expected_revised = brute_force_finish(revised_tasks, revised_lengths, boundary=1)
                self.assertEqual(revised.project_finish_day_exclusive, expected_revised)

                scheduled = {task.id: task for task in revised.scheduled_tasks}
                self.assertEqual(set(scheduled), {task.id for task in revised_tasks})
                for task in revised_tasks:
                    self.assertGreaterEqual(scheduled[task.id].start_day, revised.replanning_start_day)
                    self.assertEqual(scheduled[task.id].duration, revised_lengths[task.id])
                    for dependency in task.dependencies:
                        if dependency in scheduled:
                            self.assertGreaterEqual(scheduled[task.id].start_day, scheduled[dependency].end_day)
                for member in {task.assignee_id for task in revised_tasks}:
                    intervals = sorted(
                        (scheduled[task.id].start_day, scheduled[task.id].end_day)
                        for task in revised_tasks if task.assignee_id == member
                    )
                    for left, right in zip(intervals, intervals[1:]):
                        self.assertLessEqual(left[1], right[0])


if __name__ == "__main__":
    unittest.main()
