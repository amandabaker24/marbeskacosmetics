import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import metadata from "../data/source.json";
import { catalog, type Catalog, type Review } from "../src/domain/ingredientData";
import { recommend } from "../src/domain/recommendations";
import { emptySurvey, toggleExclusive, type Concern, type SurveyAnswers } from "../src/domain/skinSurvey";

const adult: SurveyAnswers = {
  ...emptySurvey(), age: "25-34", skinType: "oily", sensitivity: "low", pregnancy: "no",
  avoidStatus: "none", currentStatus: "none", medical: "no", concerns: ["large-pores"],
};
const review: Review = {
  approved: true, reviewer: "Test fixture", date: "2026-01-01", studyLinks: ["https://example.test/fixture"],
  approvedWording: "Test wording",
};

function seed(ids: string[], concerns: Concern[]): Catalog {
  return {
    ...catalog, ingredients: catalog.ingredients.filter(item => ids.includes(item.id)),
    reviews: {
      ingredients: Object.fromEntries(ids.map(id => [id, { ...review, approvedConcerns: concerns }])),
      concerns: Object.fromEntries(concerns.map(concern => [concern, { ...review, approvedWording: "visible texture" }])),
      products: [],
    },
  };
}
const active = (result: ReturnType<typeof recommend>) => result.steps.find(step => step.ingredientId)!;

test("bundled data matches the pinned source checksums and covers every review key and mapped tag", () => {
  for (const [file, digest] of Object.entries(metadata.sha256)) {
    assert.equal(createHash("sha256").update(readFileSync(`data/${file}`)).digest("hex"), digest);
  }
  assert.equal(metadata.licenseNotice, readFileSync("data/LICENSE", "utf8"));
  assert.match(metadata.commit, /^[0-9a-f]{40}$/);
  assert.equal(catalog.ingredients.length, 128);
  assert.equal(new Set(catalog.ingredients.map(item => item.id)).size, catalog.ingredients.length);
  const tags = new Set(catalog.ingredients.flatMap(item => item.benefits));
  for (const item of catalog.ingredients) assert.ok(catalog.reviews.ingredients[item.id], item.id);
  for (const [concern, values] of Object.entries(catalog.mapping)) {
    assert.ok(catalog.reviews.concerns[concern as Concern]);
    assert.ok(values.every(value => tags.has(value)), concern);
  }
  for (const rule of catalog.compatibility.rules) {
    assert.ok(catalog.compatibility.groups[rule.a] && catalog.compatibility.groups[rule.b]);
  }
});

test("production requires a real review record and pair approval; development candidates are labeled", () => {
  assert.equal(recommend(adult).steps.length, 5);
  assert.ok(active(recommend(adult, { preview: true })).unreviewed);
  const source = seed(["niacinamide"], ["large-pores"]);
  assert.match(active(recommend(adult, { source })).why, /may help improve the look of/);
  source.reviews.concerns["large-pores"] = { ...review, studyLinks: [] };
  assert.equal(active(recommend(adult, { source })), undefined);
  source.reviews.concerns["large-pores"] = review;
  source.reviews.ingredients.niacinamide = { ...review, approvedConcerns: [] };
  assert.equal(active(recommend(adult, { source })), undefined);
});

test("age gates leave under-18 or unanswered ages with only basic categories", () => {
  for (const age of ["under18", undefined] as const) {
    const result = recommend({ ...adult, age }, { preview: true });
    assert.deepEqual(result.steps.map(step => step.details.type), ["cleanser", "moisturizer", "sunscreen", "cleanser", "moisturizer"]);
    assert.match(result.steps[2].details.name, /SPF 30\+/);
  }
});

test("all pregnancies including unanswered and private permit only safe records", () => {
  const source = seed(["retinol", "salicylic-acid", "niacinamide"], ["large-pores"]);
  for (const pregnancy of ["pregnant", "trying", "breastfeeding", "private", undefined] as const) {
    assert.equal(active(recommend({ ...adult, pregnancy }, { source })).ingredientId, "niacinamide");
  }
  for (const id of ["retinol", "salicylic-acid"]) {
    const only = seed([id], ["large-pores"]);
    assert.equal(active(recommend({ ...adult, pregnancy: "pregnant" }, { source: only })), undefined);
    assert.equal(active(recommend(adult, { source: only })).ingredientId, id);
  }
});

test("ingredient synonyms and groups are excluded; unknown or undisclosed avoid entries fail closed", () => {
  const source = seed(["niacinamide", "retinol"], ["large-pores"]);
  for (const avoid of ["nicotinamide", "NIACINAMIDE"]) {
    assert.equal(active(recommend({ ...adult, avoidStatus: "listed", avoid }, { source })).ingredientId, "retinol");
  }
  assert.equal(active(recommend({ ...adult, avoidStatus: "listed", avoid: "retinoids" }, { source })).ingredientId, "niacinamide");
  for (const avoidStatus of [undefined, "private", "listed"] as const) {
    assert.equal(active(recommend({ ...adult, avoidStatus, avoid: "unrecognized label" }, { source })), undefined);
  }
});

test("sensitivity filters before ranking, including unknown sensitivity", () => {
  const source = seed(["retinol", "salicylic-acid"], ["large-pores"]);
  for (const sensitivity of ["high", "medium", "unsure", undefined] as const) {
    assert.equal(active(recommend({ ...adult, sensitivity }, { source })), undefined);
  }
  assert.equal(active(recommend(adult, { source: seed(["retinol"], ["large-pores"]) })).ingredientId, "retinol");
});

test("prescriptions and medical flags omit actives and advise a doctor", () => {
  for (const answers of [{ ...adult, medical: "yes" }, { ...adult, prescriptions: "tretinoin" }] as SurveyAnswers[]) {
    const result = recommend(answers, { preview: true });
    assert.equal(result.steps.length, 5);
    assert.ok(result.cautions.some(caution => /doctor/.test(caution)));
  }
  for (const medical of [undefined, "private"] as const) assert.equal(active(recommend({ ...adult, medical }, { preview: true })), undefined);
});

test("compatibility blocks conflicts in both directions and unresolved current actives", () => {
  const source = seed(["retinol", "salicylic-acid", "niacinamide"], ["large-pores"]);
  for (const actives of ["retinol", "salicylic acid"]) {
    assert.equal(active(recommend({ ...adult, currentStatus: "listed", actives }, { source })).ingredientId, "niacinamide");
  }
  for (const currentStatus of [undefined, "private", "listed"] as const) {
    assert.equal(active(recommend({ ...adult, currentStatus, actives: "unknown current product" }, { source })), undefined);
  }
  const groupOnly = seed(["retinol", "lactic-acid"], ["large-pores"]);
  groupOnly.ingredients = groupOnly.ingredients.map(item => ({ ...item, avoid_with: [] }));
  assert.equal(active(recommend({ ...adult, currentStatus: "listed", actives: "lactic acid" }, { source: groupOnly })), undefined);
});

test("ranks concern priority deterministically, suggests one active, and spaces retinoids and acids", () => {
  const source = seed(["retinol", "niacinamide"], ["large-pores", "fine-lines"]);
  const result = recommend({ ...adult, concerns: ["fine-lines", "large-pores"] }, { source });
  const only = active(result);
  assert.equal(only.ingredientId, "retinol");
  assert.equal(only.period, "PM");
  assert.deepEqual(only.rule, { kind: "weekdays", days: [0] });
  assert.equal(result.steps.filter(step => step.ingredientId).length, 1);
  assert.deepEqual(recommend({ ...adult, concerns: ["fine-lines", "large-pores"] }, { source }), result);
  const acid = active(recommend(adult, { source: seed(["salicylic-acid"], ["large-pores"]) }));
  assert.equal(acid.period, "PM");
  assert.deepEqual(acid.rule, { kind: "weekdays", days: [0] });
});

test("empty matches and a simple routine still return the five basics", () => {
  const source = seed(["niacinamide"], ["large-pores"]);
  for (const answers of [{ ...adult, concerns: [] }, { ...adult, length: "simple" }] as SurveyAnswers[]) {
    const result = recommend(answers, { source });
    assert.equal(result.steps.length, 5);
    assert.ok(result.basicReason);
  }
});

test("a Marbeska suggestion requires a complete reviewed formula and respects allergies and budget", () => {
  const source = seed(["niacinamide", "glycerin"], ["large-pores"]);
  const product = { ...review, name: "Fixture Essence", fullFormulaVerified: true, priceUSD: 42,
    targetIngredientId: "niacinamide", ingredients: ["niacinamide", "glycerin"] };
  source.reviews.products = [product];
  assert.equal(active(recommend(adult, { source })).details.brand, "Marbeska");
  assert.equal(active(recommend({ ...adult, avoidStatus: "listed", avoid: "glycerin" }, { source })).details.brand, "");
  assert.equal(active(recommend({ ...adult, budget: "under25" }, { source })).details.brand, "");
  for (const updated of [{ ...product, fullFormulaVerified: false }, { ...product, ingredients: ["niacinamide", "unknown"] }]) {
    source.reviews.products = [updated];
    assert.equal(active(recommend(adult, { source })).details.brand, "");
  }
});

test("explicit avoid cautions resolve dataset synonyms and umbrella acid groups", () => {
  const source = seed(["retinol", "ascorbic-acid"], ["large-pores"]);
  source.compatibility = { ...source.compatibility, rules: [] };
  assert.equal(active(recommend({ ...adult, currentStatus: "listed", actives: "ascorbic acid" }, { source })), undefined);

  const acids = seed(["niacinamide", "glycolic-acid"], ["large-pores"]);
  acids.compatibility = { ...acids.compatibility, rules: [] };
  acids.ingredients = acids.ingredients.map(item => item.id === "niacinamide"
    ? { ...item, avoid_with: ["Direct acids (low pH)"] } : item);
  assert.equal(active(recommend({ ...adult, currentStatus: "listed", actives: "glycolic acid" }, { source: acids })), undefined);
});

test("the updated pregnancy, allergy, and current-use choices preserve conservative gates", () => {
  const answers: SurveyAnswers = { ...adult, allergies: ["none"], currentActives: ["none"] };
  const source = seed(["retinol", "niacinamide", "salicylic-acid"], ["large-pores"]);
  assert.equal(active(recommend({ ...answers, pregnancy: "yes" }, { source })).ingredientId, "niacinamide");
  for (const allergy of ["fragrance", "salicylates"] as const) {
    assert.equal(active(recommend({ ...answers, allergies: [allergy] }, { source })), undefined);
  }
  assert.equal(active(recommend({ ...answers, allergies: ["other"], avoid: "Vitamin B3" },
    { source: seed(["niacinamide"], ["large-pores"]) })), undefined);
  assert.equal(active(recommend({ ...answers, currentActives: ["retinoid", "aha-bha"] }, { source })).ingredientId, "niacinamide");
  assert.equal(active(recommend({ ...answers, currentActives: ["vitamin-c"] },
    { source: seed(["retinol", "ascorbic-acid"], ["large-pores"]) })), undefined);
  assert.equal(active(recommend({ ...answers, currentActives: ["benzoyl-peroxide"] },
    { source: seed(["retinol", "benzoyl-peroxide"], ["large-pores"]) })), undefined);
  assert.equal(active(recommend({ ...answers, currentActives: ["unsure"] }, { source })), undefined);
  const prescription = recommend({ ...answers, currentActives: ["prescription"] }, { source });
  assert.equal(active(prescription), undefined);
  assert.ok(prescription.cautions.some(caution => /doctor/.test(caution)));
  assert.equal(active(recommend({ ...answers, medical: "unsure" }, { source })), undefined);
});

test("new concern and preference answers affect eligible matches and the basic routine", () => {
  const source = seed(["niacinamide", "retinol"], ["oiliness", "texture"]);
  const answers: SurveyAnswers = { ...adult, concerns: ["oiliness", "texture"], products: ["cleanser"],
    sunscreenUse: "sometimes", length: "4-5", texture: "gel", allergies: ["none"], currentActives: ["none"] };
  const result = recommend(answers, { source });
  assert.equal(active(result).ingredientId, "niacinamide");
  assert.equal(active(recommend({ ...answers, concerns: ["texture", "oiliness"] }, { source })).ingredientId, "retinol");
  assert.ok(result.steps.some(step => step.details.name === "Gel moisturizer"));
  assert.ok(result.steps.some(step => /Already part/.test(step.why)));
  assert.ok(result.steps.some(step => /regular morning step/.test(step.why)));
  assert.equal(recommend({ ...answers, length: "2-3" }, { source }).steps.length, 5);
  assert.equal(recommend({ ...answers, length: "6-plus" }, { source }).steps.filter(step => step.ingredientId).length, 1);
});

test("new budget brackets cap branded product suggestions at the top of the selected range", () => {
  const source = seed(["niacinamide"], ["large-pores"]);
  source.reviews.products = [{
    ...review, name: "Fixture", fullFormulaVerified: true, priceUSD: 44.50,
    targetIngredientId: "niacinamide", ingredients: ["niacinamide"],
  }];
  assert.equal(active(recommend({ ...adult, budget: "25-34" }, { source })).details.brand, "");
  assert.equal(active(recommend({ ...adult, budget: "35-44" }, { source })).details.brand, "Marbeska");
  assert.equal(active(recommend({ ...adult, budget: "45-plus" }, { source })).details.brand, "Marbeska");
});

test("none and not sure are exclusive on multi-select questions", () => {
  const exclusive = ["none", "unsure"];
  assert.deepEqual(toggleExclusive(["retinoid"], "vitamin-c", exclusive), ["retinoid", "vitamin-c"]);
  assert.deepEqual(toggleExclusive(["retinoid", "vitamin-c"], "unsure", exclusive), ["unsure"]);
  assert.deepEqual(toggleExclusive(["none"], "retinoid", exclusive), ["retinoid"]);
  assert.deepEqual(toggleExclusive(["retinoid"], "retinoid", exclusive), []);
});

test("texture preferences can differ by product type without changing prior single-choice answers", () => {
  const source = seed(["hyaluronic-acid"], ["dryness"]);
  const answers: SurveyAnswers = { ...adult, concerns: ["dryness"], textures: ["watery", "rich"] };
  const result = recommend(answers, { source });
  assert.deepEqual(result.steps.filter(step => step.details.type === "moisturizer").map(step => step.details.name),
    ["Cream moisturizer", "Cream moisturizer"]);
  assert.equal(active(result).details.type, "essence");
  assert.match(active(result).why, /watery essence/);
  assert.equal(recommend({ ...answers, textures: ["watery"] }, { source }).steps.find(step => step.details.type === "moisturizer")?.details.name,
    "Moisturizer");
  assert.equal(recommend({ ...answers, textures: undefined, texture: "gel" }, { source }).steps.find(step => step.details.type === "moisturizer")?.details.name,
    "Gel moisturizer");
  assert.deepEqual(toggleExclusive(["watery", "rich"], "no-preference", ["no-preference"]), ["no-preference"]);
});
