import unittest
from datetime import timedelta

from benchmarks.run_benchmarks import instance_hash, make_instance, objective_lower_bound, solution_hash
from project_calendar import ProjectCalendar, end_of_day_boundary
from solver import reschedule_project, solve_schedule


class SyntheticBenchmarkTests(unittest.TestCase):
    def test_fixed_seed_recreates_identical_input(self):
        first = make_instance(10, 3, 20261129)
        second = make_instance(10, 3, 20261129)
        self.assertEqual(instance_hash(*first), instance_hash(*second))
        self.assertEqual(first[0].model_dump(mode="json"), second[0].model_dump(mode="json"))
        self.assertEqual(first[1].model_dump(mode="json"), second[1].model_dump(mode="json"))

    def test_reported_lower_bounds_do_not_exceed_solved_finishes(self):
        ir, progress = make_instance(10, 3, 20261129)
        initial = solve_schedule(ir, scheduling_mode="member", deterministic_search=True, random_seed=20261129)
        self.assertIn(initial.status, ("OPTIMAL", "FEASIBLE"))
        self.assertLessEqual(objective_lower_bound(ir, "initial", progress), initial.makespan)

        calendar = ProjectCalendar(project_start_date=progress.progress_as_of_date - timedelta(days=1))
        boundary = end_of_day_boundary(calendar.project_start_date, progress.progress_as_of_date)
        revised = reschedule_project(ir, calendar, progress, deterministic_search=True, random_seed=20261129)
        self.assertIn(revised.status, ("OPTIMAL", "FEASIBLE"))
        self.assertEqual(revised.replanning_start_day, boundary)
        self.assertLessEqual(objective_lower_bound(ir, "reschedule", progress, boundary=boundary),
                             revised.project_finish_day_exclusive)

    def test_fixed_seed_reproduces_schedule_outputs(self):
        seed = 20261129
        ir, progress = make_instance(10, 3, seed)
        calendar = ProjectCalendar(project_start_date=progress.progress_as_of_date - timedelta(days=1))

        for mode in ("initial", "reschedule"):
            if mode == "initial":
                first = solve_schedule(ir, scheduling_mode="member", deterministic_search=True, random_seed=seed)
                second = solve_schedule(ir, scheduling_mode="member", deterministic_search=True, random_seed=seed)
            else:
                first = reschedule_project(ir, calendar, progress, deterministic_search=True, random_seed=seed)
                second = reschedule_project(ir, calendar, progress, deterministic_search=True, random_seed=seed)
            self.assertEqual(first.status, second.status)
            self.assertEqual(solution_hash(first, mode), solution_hash(second, mode))


if __name__ == "__main__":
    unittest.main()
