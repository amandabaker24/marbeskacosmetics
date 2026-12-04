import { catalog, type Catalog, type Ingredient, type Review } from "./ingredientData";
import type { Period, Rule, StepDetails } from "./routines";
import { concernLabels, type Concern, type CurrentActive, type SurveyAnswers } from "./skinSurvey";

export type RecommendationStep = {
  id: string;
  period: Period;
  details: StepDetails;
  rule: Rule;
  why: string;
  ingredientId?: string;
  unreviewed?: boolean;
};
export type Recommendation = { steps: RecommendationStep[]; cautions: string[]; basicReason?: string };

const evidenceRank = { strong: 2, moderate: 1, limited: 0 };
const irritationRank = { low: 0, medium: 1, high: 2 };
const gradualGroups = new Set(["retinoids", "aha", "bha", "pha", "azelaic"]);
const groupAliases: Record<string, readonly string[]> = {
  ascorbicacidvitaminc: ["vitamin_c_pure"],
  directacidslowph: ["aha", "bha", "pha"],
};

function normalize(name: string) {
  return name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
}
function names(ingredient: Ingredient) {
  return [ingredient.id, ingredient.common_name, ingredient.inci_name, ...(ingredient.also_known_as ?? [])].map(normalize);
}

function groupMatches(token: string, group: string) {
  const key = normalize(group);
  return token === key || token === key.replace(/s$/, "") || token === `${key}s`
    || !!groupAliases[token]?.includes(group);
}

function identifiers(text: string, source: Catalog) {
  const tokens = text.split(/[,;\n]+/).map(normalize).filter(Boolean);
  const ids = new Set<string>();
  let unknown = tokens.length === 0;
  for (const token of tokens) {
    const matches = source.ingredients.filter(item => names(item).includes(token)).map(item => item.id);
    for (const [group, members] of Object.entries(source.compatibility.groups)) {
      if (groupMatches(token, group)) matches.push(...members);
    }
    if (matches.length === 0) unknown = true;
    for (const id of matches) ids.add(id);
  }
  return { ids, unknown };
}

function approved(review?: Review): review is Review & { approvedWording: string } {
  return !!(review?.approved && review.reviewer?.trim() && review.date && /^\d{4}-\d{2}-\d{2}$/.test(review.date)
    && review.approvedWording?.trim() && review.studyLinks.some(link => /^https:\/\//.test(link)));
}

function groups(ingredient: Ingredient, source: Catalog) {
  return Object.entries(source.compatibility.groups).filter(([, ids]) => ids.includes(ingredient.id)).map(([name]) => name);
}

function incompatible(first: Ingredient, second: Ingredient, source: Catalog) {
  const firstGroups = groups(first, source);
  const secondGroups = groups(second, source);
  const avoids = (from: Ingredient, to: Ingredient, toGroups: string[]) => (from.avoid_with ?? []).some(value => {
    const token = normalize(value);
    return names(to).includes(token) || toGroups.some(group => groupMatches(token, group));
  });
  if (avoids(first, second, secondGroups) || avoids(second, first, firstGroups)) return true;
  return source.compatibility.rules.some(({ a, b, severity }) =>
    (severity === "avoid" || severity === "caution") &&
    ((firstGroups.includes(a) && secondGroups.includes(b)) || (firstGroups.includes(b) && secondGroups.includes(a))));
}

const activeGroups: Partial<Record<CurrentActive, readonly string[]>> = {
  retinoid: ["retinoids"],
  "aha-bha": ["aha", "bha"],
  "benzoyl-peroxide": ["benzoyl_peroxide"],
  "vitamin-c": ["vitamin_c_pure", "vitamin_c_derivative"],
};

function currentIngredients(answers: SurveyAnswers, source: Catalog) {
  if (answers.currentActives) {
    const selected = answers.currentActives;
    return {
      ids: new Set(selected.flatMap(value => (activeGroups[value] ?? []).flatMap(group => source.compatibility.groups[group] ?? []))),
      unknown: selected.length === 0 || selected.includes("unsure"),
    };
  }
  if (answers.currentStatus === "listed") return identifiers(answers.actives, source);
  return { ids: new Set<string>(), unknown: answers.currentStatus !== "none" };
}

function avoidedIngredients(answers: SurveyAnswers, source: Catalog) {
  if (answers.allergies) {
    if (answers.allergies.includes("other")) return identifiers(answers.avoid, source);
    return { ids: new Set<string>(), unknown: answers.allergies.length === 0 };
  }
  if (answers.avoidStatus === "listed") return identifiers(answers.avoid, source);
  return { ids: new Set<string>(), unknown: answers.avoidStatus !== "none" };
}

function passesSafety(ingredient: Ingredient, answers: SurveyAnswers, avoids: Set<string>) {
  if (avoids.has(ingredient.id) || (answers.pregnancy !== "no" && ingredient.pregnancy_safe !== "safe")) return false;
  // A starter routine only considers higher-irritancy options when low sensitivity is explicit.
  return ingredient.irritancy === "low" || answers.sensitivity === "low";
}

function basics(answers: SurveyAnswers): RecommendationStep[] {
  const moisturizerTexture = answers.textures
    ? answers.textures.find(value => value === "gel" || value === "rich")
    : answers.texture;
  const moisturizer = moisturizerTexture === "gel" ? "Gel moisturizer"
    : moisturizerTexture === "rich" ? "Cream moisturizer"
    : moisturizerTexture && moisturizerTexture !== "no-preference" ? "Lightweight moisturizer" : "Moisturizer";
  const step = (period: Period, type: StepDetails["type"], name: string, why: string): RecommendationStep => ({
    id: `${period}-${type}`, period, rule: { kind: "daily" }, details: { type, name, brand: "", note: "" },
    why: type !== "other" && answers.products?.includes(type) ? `Already part of your routine. ${why}` : why,
  });
  const cleanser = (period: Period) => step(period, "cleanser", "Gentle cleanser", "A simple wash to remove surface buildup.");
  const moisture = (period: Period) => step(period, "moisturizer", moisturizer, moisturizer !== "Moisturizer"
    ? "A basic moisturizing step that fits your preferred texture." : "A basic moisturizing step.");
  return [
    cleanser("AM"), moisture("AM"),
    step("AM", "sunscreen", "Broad-spectrum sunscreen SPF 30+",
      answers.sunscreenUse && answers.sunscreenUse !== "daily"
        ? "Make sunscreen a regular morning step. Follow the product label."
        : "A daily sun protection step. Follow the product label."),
    cleanser("PM"), moisture("PM"),
  ];
}

function cosmeticCandidate(ingredient: Ingredient, groupNames: readonly string[]) {
  return ingredient.id !== "adapalene" && !groupNames.includes("benzoyl_peroxide") &&
    !groupNames.includes("sunscreen") && !ingredient.category.some(category => /preservative|surfactant|colorant|ph adjuster|fragrance/i.test(category));
}

function rankCandidates(answers: SurveyAnswers, source: Catalog, preview: boolean, avoids: Set<string>, current: Set<string>) {
  const currentIngredients = source.ingredients.filter(item => current.has(item.id));
  return source.ingredients.flatMap(ingredient => {
    const ingredientGroups = groups(ingredient, source);
    const gradual = ingredientGroups.some(group => gradualGroups.has(group)) || ingredient.category.includes("Exfoliant");
    if (!cosmeticCandidate(ingredient, ingredientGroups) || (gradual && ingredient.time_of_use === "AM") || !passesSafety(ingredient, answers, avoids)
      || current.has(ingredient.id) || currentIngredients.some(other => incompatible(ingredient, other, source))) return [];
    // Only sunscreen can be guaranteed as a companion in the starter plan.
    if (source.compatibility.rules.some(({ a, b, severity }) => severity === "essential" &&
      ((ingredientGroups.includes(a) && b !== "sunscreen") || (ingredientGroups.includes(b) && a !== "sunscreen")))) return [];
    const review = source.reviews.ingredients[ingredient.id];
    const concern = answers.concerns.find(value => ingredient.benefits.some(benefit => source.mapping[value].includes(benefit)) &&
      (preview || (approved(review) && review?.approvedConcerns.includes(value) && approved(source.reviews.concerns[value]))));
    if (!concern) return [];
    const concernReview = source.reviews.concerns[concern];
    const wording = approved(review) && review?.approvedConcerns.includes(concern) && approved(concernReview)
      ? { ingredient: review.approvedWording, concern: concernReview.approvedWording } : undefined;
    const skinTypeFit = answers.skinType && ingredient.skin_types.includes(answers.skinType) ? 2
      : ingredient.skin_types.includes("all") ? 1 : 0;
    return [{ ingredient, ingredientGroups, gradual, concern, wording, skinTypeFit }];
  }).sort((a, b) =>
    answers.concerns.indexOf(a.concern) - answers.concerns.indexOf(b.concern) ||
    evidenceRank[b.ingredient.evidence_level] - evidenceRank[a.ingredient.evidence_level] ||
    b.skinTypeFit - a.skinTypeFit ||
    irritationRank[a.ingredient.irritancy] - irritationRank[b.ingredient.irritancy] ||
    (a.ingredient.id < b.ingredient.id ? -1 : 1),
  );
}

function ownProduct(
  target: Ingredient, concern: Concern, answers: SurveyAnswers, source: Catalog,
  avoids: Set<string>, current: Set<string>,
) {
  const budgetLimits: Partial<Record<NonNullable<SurveyAnswers["budget"]>, number>> = {
    under25: 25, "25-34": 35, "35-44": 45,
  };
  const maxPrice = (answers.budget && budgetLimits[answers.budget]) ?? Infinity;
  const inBudget = (price: number) => Number.isFinite(price) && price >= 0 &&
    (answers.budget === "25-50" ? price <= 50 : price < maxPrice);
  return source.reviews.products.find(product => {
    if (!approved(product) || !product.fullFormulaVerified || !inBudget(product.priceUSD) ||
      product.targetIngredientId !== target.id || !product.ingredients.includes(target.id)) return false;
    const formula = product.ingredients.map(id => source.ingredients.find(item => item.id === id));
    return formula.every((item, index) => item && approved(source.reviews.ingredients[item.id]) &&
      passesSafety(item, answers, avoids) && (item.id === target.id
        ? source.reviews.ingredients[item.id]?.approvedConcerns.includes(concern)
        : groups(item, source).some(group => group === "hydrators" || group === "barrier_lipids")) &&
      !source.ingredients.some(other => current.has(other.id) && incompatible(item, other, source)) &&
      !formula.slice(index + 1).some(other => other && incompatible(item, other, source)));
  });
}

export function recommend(answers: SurveyAnswers, { preview = false, source = catalog }: { preview?: boolean; source?: Catalog } = {}): Recommendation {
  const steps = basics(answers);
  const cautions = ["Check the full ingredient list for anything you avoid. If you try a new product, test it on a small area of intact skin first. Follow the label and stop if you notice a reaction."];
  if (answers.pregnancy !== "no") cautions.push("If you are pregnant, trying to become pregnant, or breastfeeding, check new products with your clinician.");
  if (answers.prescriptions.trim() || answers.currentActives?.includes("prescription") || answers.medical === "yes") {
    cautions[0] = "Check ingredient lists for anything you avoid. Ask your doctor before changing your routine or testing a new product.";
    cautions.push("If you have painful breakouts, a rash, open skin, or a changing spot, seek medical advice.");
    return { steps, cautions, basicReason: "The plan sticks to basic categories while you check with your doctor." };
  }
  if (!answers.age || answers.age === "under18") return { steps, cautions, basicReason: "This plan uses only the three basic product categories." };
  if (answers.medical !== "no") {
    return { steps, cautions, basicReason: "The plan stays with basics when information needed for an ingredient suggestion is unavailable." };
  }
  if (answers.length === "simple" || answers.length === "2-3") {
    return { steps, cautions, basicReason: "This matches your preference for an essentials-only routine." };
  }
  if (answers.allergies?.some(value => value === "fragrance" || value === "salicylates")) {
    return { steps, cautions, basicReason: "The plan stays with basic categories because the dataset cannot verify complete allergen information." };
  }

  const avoids = avoidedIngredients(answers, source);
  const current = currentIngredients(answers, source);
  if (avoids.unknown || current.unknown) {
    return { steps, cautions, basicReason: "The plan stays with basics when ingredient or compatibility information is unavailable." };
  }
  const [candidate] = rankCandidates(answers, source, preview, avoids.ids, current.ids);
  if (!candidate) return { steps, cautions, basicReason: "The basic routine is available when there’s no suitable ingredient suggestion." };

  const { ingredient, ingredientGroups, gradual, concern, wording } = candidate;
  const period = gradual || ingredient.time_of_use === "PM" ? "PM" : "AM";
  const product = wording ? ownProduct(ingredient, concern, answers, source, avoids.ids, current.ids) : undefined;
  const isEssence = ingredientGroups.includes("hydrators");
  const essenceTexture = answers.textures?.find(value => value === "watery" || value === "milky");
  const essenceHint = isEssence && !product && essenceTexture
    ? ` Look for a ${essenceTexture} essence if you choose this step.` : "";
  const step: RecommendationStep = {
    id: `${period}-optional`, period, ingredientId: ingredient.id, unreviewed: !wording,
    rule: gradual ? { kind: "weekdays", days: [0] } : { kind: "daily" },
    details: {
      type: isEssence ? "essence" : "serum",
      name: product?.name ?? ingredient.common_name, brand: product ? "Marbeska" : "",
      note: gradual ? "Optional evening step. Follow the product directions." : "",
    },
    why: wording
      ? `${wording.ingredient} It may help improve the look of ${wording.concern}.${product ? ` ${product.approvedWording}` : ""}${essenceHint}`
      : `Development preview only. Dataset match for ${concernLabels[concern].toLowerCase()} awaits review.`,
  };
  if (gradual) cautions.push("Introduce only one active at a time. This calendar preview places the optional step on one evening a week. Follow the product label and keep daily sun protection.");
  steps.splice(steps.findIndex(item => item.period === period && item.details.type === "moisturizer"), 0, step);
  return { steps, cautions };
}
