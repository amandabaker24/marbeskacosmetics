import assert from "node:assert/strict";
import { test } from "node:test";
import { addStep, emptyPlanner, routine, toggleCompletion } from "../src/domain/routines";
import { importRecommendation, importSignature, RoutineImportError } from "../src/domain/recommendationImport";
import { recommend, type RecommendationStep } from "../src/domain/recommendations";
import { emptySurvey } from "../src/domain/skinSurvey";

const day = "2026-12-03";
const basics = recommend(emptySurvey()).steps;
const active: RecommendationStep = {
  id: "active", period: "PM", rule: { kind: "weekdays", days: [0] }, ingredientId: "retinol", unreviewed: false,
  details: { type: "serum", name: "Fixture active", brand: "", note: "" }, why: "Fixture only",
};

test("add mode leaves existing steps and dates intact and repeated imports do not duplicate basics", () => {
  const data = emptyPlanner();
  const saved = addStep(data, "2026-12-02", "AM", { ...basics[0].details, name: "My cleanser" }, { kind: "daily" });
  toggleCompletion(data, day, "AM", saved);
  assert.equal(importRecommendation(data, day, basics), 4);
  assert.equal(importRecommendation(data, day, basics), 0);
  assert.equal(routine(data, day, "AM")[0].details.name, "My cleanser");
  assert.equal(routine(data, day, "AM")[0].done, true);
  assert.equal(routine(data, "2026-12-02", "AM").length, 1);
});

test("replacement checks confirmation, retains history and replaces only chosen periods", () => {
  const data = emptyPlanner();
  const prior = "2026-12-02";
  const am = addStep(data, prior, "AM", { ...basics[0].details, name: "My cleanser" }, { kind: "daily" });
  const pm = addStep(data, prior, "PM", { ...basics[3].details, name: "My evening cleanser" }, { kind: "daily" });
  toggleCompletion(data, prior, "AM", am);
  const morning = basics.filter(step => step.period === "AM");
  const stale = importSignature(data, day, morning);
  addStep(data, day, "AM", basics[1].details, { kind: "daily" });
  assert.throws(() => importRecommendation(data, day, morning, { confirmedSignature: stale }), RoutineImportError);
  const signature = importSignature(data, day, morning);
  assert.equal(importRecommendation(data, day, morning, { confirmedSignature: signature }), 3);
  assert.equal(routine(data, prior, "AM")[0].done, true);
  assert.equal(routine(data, day, "AM").length, 3);
  assert.equal(routine(data, day, "PM")[0].stepId, pm);
});

test("unreviewed ingredients, missing SPF and possible calendar conflicts block import atomically", () => {
  const data = emptyPlanner();
  const future = "2026-12-20";
  addStep(data, future, "PM", { ...active.details, name: "Existing serum" }, { kind: "daily" });
  const before = structuredClone(data);
  for (const steps of [[], [active], [...basics, { ...active, unreviewed: true }], [...basics, active]]) {
    assert.throws(() => importRecommendation(data, day, steps), RoutineImportError);
    assert.deepEqual(data, before);
  }
  const steps = [...basics, active];
  importRecommendation(data, day, steps, { confirmedSignature: importSignature(data, day, steps) });
  assert.equal(routine(data, "2026-12-06", "PM").some(step => step.details.type === "serum"), false);
  assert.equal(routine(data, "2026-12-07", "PM").some(step => step.details.type === "serum"), true);
  assert.equal(importRecommendation(data, day, steps), 0);
});

test("existing sunscreen must specify broad-spectrum SPF 30 or higher to keep an optional ingredient", () => {
  const data = emptyPlanner();
  addStep(data, day, "AM", { ...basics[2].details, name: "Sunscreen SPF 15" }, { kind: "daily" });
  const steps = [...basics, active];
  assert.throws(() => importRecommendation(data, day, steps), /broad-spectrum SPF 30/);
  assert.equal(data.segments.length, 1);
  assert.equal(importRecommendation(data, day, basics), 4);
});
