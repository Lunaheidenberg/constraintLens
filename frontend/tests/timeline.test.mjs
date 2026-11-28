import assert from "node:assert/strict";
import test from "node:test";
import { timelineAxis } from "../src/timeline.ts";

test("a one-day plan uses the whole day, with its completion marker centered", () => {
  const { ticks, position } = timelineAxis("2026-11-12", 1);
  assert.deepEqual(ticks, [{ day: 0, label: "12/11/2026" }]);
  assert.equal(position(0), "0%");
  assert.equal(position(0.5), "50%");
  assert.equal(position(1), "100%");
});

test("cross-year ticks show full dates and keep bars aligned to calendar offsets", () => {
  const { ticks, position } = timelineAxis("2025-12-30", 4);
  assert.deepEqual(ticks.map(({ label }) => label), ["30/12/2025", "31/12/2025", "01/01/2026", "02/01/2026"]);
  assert.equal(position(ticks[2].day), "50%");
});

test("a long range remains scrollable and suppresses a tick label that would clip", () => {
  const { width, ticks, position } = timelineAxis("2026-01-01", 100);
  assert.ok(width > 1024);
  assert.equal(ticks.at(-1).day, 85);
  assert.ok(ticks.at(-1).label);
  const tight = timelineAxis("2026-01-01", 17);
  assert.deepEqual(tight.ticks.at(-1), { day: 15, label: null });
  assert.equal(position(100), "100%");
});

test("same-year projects up to 16 days show daily DD/MM ticks", () => {
  const { width, ticks, position } = timelineAxis("2026-11-28", 12);
  assert.equal(width, 208 + 12 * 54);
  assert.equal(ticks.length, 12);
  assert.deepEqual(ticks.map(({ label }) => label), [
    "28/11", "29/11", "30/11", "01/12", "02/12", "03/12",
    "04/12", "05/12", "06/12", "07/12", "08/12", "09/12",
  ]);
  assert.equal(position(3), "25%");
});

test("explicit day, twoDays, and week scales adjust step size and scrollable width", () => {
  const daily = timelineAxis("2026-04-01", 30, "day");
  assert.equal(daily.ticks.length, 30);
  assert.equal(daily.ticks[0].label, "01/04");
  assert.equal(daily.ticks[29].label, "30/04");
  assert.ok(daily.width >= 2000);

  const everyTwo = timelineAxis("2026-04-01", 12, "twoDays");
  assert.deepEqual(everyTwo.ticks.map(({ day, label }) => [day, label]), [
    [0, "01/04"], [2, "03/04"], [4, "05/04"], [6, "07/04"], [8, "09/04"], [10, "11/04"],
  ]);

  const weeklyCrossYear = timelineAxis("2025-12-25", 21, "week");
  assert.deepEqual(weeklyCrossYear.ticks.map(({ day, label }) => [day, label]), [
    [0, "25/12/2025"], [7, "01/01/2026"], [14, "08/01/2026"],
  ]);
});
