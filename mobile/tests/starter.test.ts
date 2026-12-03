import { strict as assert } from "node:assert";
import { test } from "node:test";
import { emptyPlanner, routine } from "../src/domain/routines";
import { addStarter } from "../src/domain/starter";

test("the starter installs the requested AM and PM steps in order exactly once", () => {
  const state = emptyPlanner();
  const day = "2026-12-31";
  addStarter(state, day);
  addStarter(state, day);
  assert.deepEqual(routine(state, day, "AM").map(step => step.details.type), ["cleanser", "essence", "moisturizer", "sunscreen"]);
  assert.deepEqual(routine(state, "2027-01-01", "PM").map(step => step.details.type), ["cleanser", "essence", "moisturizer"]);
  assert.equal(routine(state, "2026-12-30", "AM").length, 0);
});
