import { strict as assert } from "node:assert";
import { test } from "node:test";
import { addDays, localDay, weekOf } from "../src/domain/dates";
import { addStep, changeStep, copyRoutines, emptyPlanner, reorder, routine, type StepDetails } from "../src/domain/routines";

const details: StepDetails = { type: "essence", name: "Essence", brand: "", note: "" };

test("calendar arithmetic preserves civil dates over month, year and daylight saving boundaries", () => {
  assert.equal(addDays("2026-03-07", 2), "2026-03-09");
  assert.equal(addDays("2026-11-01", -1), "2026-10-31");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.deepEqual(weekOf("2027-01-01"), [
    "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
  ]);
  assert.equal(localDay(new Date(2026, 0, 1, 0, 1)), "2026-01-01");
});

test("repeat rules honor the start date, chosen weekdays and time of day", () => {
  const state = emptyPlanner();
  addStep(state, "2026-12-01", "AM", details, { kind: "daily" });
  addStep(state, "2026-12-01", "AM", { ...details, name: "Weekly" }, { kind: "weekdays", days: [0, 2] });
  addStep(state, "2026-12-02", "PM", details, { kind: "once" });
  assert.equal(routine(state, "2026-11-30", "AM").length, 0);
  assert.equal(routine(state, "2026-12-01", "AM").length, 1);
  assert.equal(routine(state, "2026-12-02", "AM").length, 2);
  assert.equal(routine(state, "2026-12-02", "PM").length, 1);
  assert.equal(routine(state, "2026-12-03", "PM").length, 0);
});

test("single-day and future edits preserve history, and all edits apply across the series", () => {
  const state = emptyPlanner();
  const daily = { kind: "daily" } as const;
  const first = "2026-12-01";
  addStep(state, first, "AM", details, daily);
  const original = routine(state, first, "AM")[0];
  changeStep(state, original, "2026-12-02", "day", { ...details, name: "Exception" }, daily);
  changeStep(state, original, "2026-12-03", "future", { ...details, name: "Future" }, daily);
  assert.equal(routine(state, first, "AM")[0].details.name, "Essence");
  assert.equal(routine(state, "2026-12-02", "AM")[0].details.name, "Exception");
  assert.equal(routine(state, "2026-12-04", "AM")[0].details.name, "Future");
  changeStep(state, original, "2026-12-04", "all", { ...details, name: "Updated" }, daily);
  assert.equal(routine(state, first, "AM")[0].details.name, "Updated");
  assert.equal(routine(state, "2026-12-02", "AM")[0].details.name, "Updated");
  assert.equal(routine(state, "2026-12-04", "AM")[0].stepId, original.stepId);
});

test("delete a single date, then end a series without affecting its previous dates", () => {
  const state = emptyPlanner();
  const daily = { kind: "daily" } as const;
  addStep(state, "2026-12-01", "PM", details, daily);
  const original = routine(state, "2026-12-01", "PM")[0];
  changeStep(state, original, "2026-12-02", "day", null, daily);
  changeStep(state, original, "2026-12-04", "future", null, daily);
  assert.equal(routine(state, "2026-12-02", "PM").length, 0);
  assert.equal(routine(state, "2026-12-03", "PM").length, 1);
  assert.equal(routine(state, "2026-12-04", "PM").length, 0);
  changeStep(state, original, "2026-12-03", "all", null, daily);
  assert.equal(routine(state, "2026-12-01", "PM").length, 0);
});

test("reordering is date-local and copied steps preserve the selected order", () => {
  const state = emptyPlanner();
  const source = "2026-12-01";
  const target = "2026-12-02";
  addStep(state, source, "AM", details, { kind: "once" });
  const second = addStep(state, source, "AM", { ...details, name: "Cleanser" }, { kind: "once" });
  reorder(state, source, "AM", second, -1);
  copyRoutines(state, source, [source, target, target]);
  assert.deepEqual(routine(state, target, "AM").map(step => step.details.name), ["Cleanser", "Essence"]);
  assert.equal(routine(state, "2026-12-03", "AM").length, 0);
});
