import { strict as assert } from "node:assert";
import { test } from "node:test";
import { dayProgress, streak, weeklyProgress } from "../src/domain/progress";
import { addStep, changeStep, copyRoutines, emptyPlanner, routine, toggleCompletion, type StepDetails } from "../src/domain/routines";

const details: StepDetails = { type: "cleanser", name: "Cleanser", brand: "", note: "" };

test("checkoffs are date-specific and support empty, partial, complete and unchecked days", () => {
  const state = emptyPlanner();
  const day = "2026-12-02";
  const am = addStep(state, day, "AM", details, { kind: "daily" });
  const pm = addStep(state, day, "PM", details, { kind: "daily" });
  assert.equal(dayProgress(state, "2026-12-01").status, "No routine");
  assert.equal(dayProgress(state, day).status, "Not started");
  toggleCompletion(state, day, "AM", am);
  assert.equal(dayProgress(state, day).status, "Partial");
  toggleCompletion(state, day, "PM", pm);
  assert.equal(dayProgress(state, day).status, "Complete");
  assert.equal(dayProgress(state, "2026-12-03").status, "Not started");
  toggleCompletion(state, day, "PM", pm);
  assert.equal(dayProgress(state, day).checked, 1);
});

test("a future edit preserves checkoffs for the same step and a copied routine starts unchecked", () => {
  const state = emptyPlanner();
  const day = "2026-12-02";
  const id = addStep(state, day, "AM", details, { kind: "daily" });
  toggleCompletion(state, day, "AM", id);
  changeStep(state, routine(state, day, "AM")[0], day, "future", { ...details, name: "Edited" }, { kind: "daily" });
  assert.equal(routine(state, day, "AM")[0].done, true);
  copyRoutines(state, day, ["2026-12-03"]);
  assert.equal(dayProgress(state, "2026-12-03").checked, 0);
});

test("weekly totals and streak skip unplanned days without penalizing today in progress", () => {
  const state = emptyPlanner();
  const id = addStep(state, "2026-12-01", "AM", details, { kind: "weekdays", days: [1, 3, 5] });
  toggleCompletion(state, "2026-12-01", "AM", id);
  toggleCompletion(state, "2026-12-03", "AM", id);
  assert.equal(streak(state, "2026-12-05"), 2);
  assert.equal(streak(state, "2026-12-06"), 0);
  const summary = weeklyProgress(state, "2026-12-05");
  assert.deepEqual([summary.checked, summary.total, summary.completeDays], [2, 3, 2]);
});
