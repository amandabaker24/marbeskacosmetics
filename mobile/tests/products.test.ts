import { strict as assert } from "node:assert";
import { test } from "node:test";
import { fromProduct, removeProduct, storeProduct } from "../src/domain/products";
import { addStep, emptyPlanner, routine } from "../src/domain/routines";

test("the sample is reusable and shelf edits do not change a saved routine", () => {
  const data = emptyPlanner(true);
  const [product] = data.products;
  assert.equal(product.name, "The Fountain Essence");
  assert.equal(product.brand, "Marbeska");
  const day = "2026-12-03";
  addStep(data, day, "AM", fromProduct(product, "My note"), { kind: "daily" });
  storeProduct(data, { ...product, name: "Updated shelf name" }, product.id);
  assert.equal(data.products.length, 1);
  removeProduct(data, product.id);
  assert.equal(data.products.length, 0);
  const [step] = routine(data, day, "AM");
  assert.equal(step.details.name, "The Fountain Essence");
  assert.equal(step.details.note, "My note");
});
