import sourceIngredients from "../../data/ingredients.json";
import sourceRules from "../../data/compatibility_rules.json";
import mapping from "../../data/concern_mapping.json";
import reviews from "../../data/review.json";
import type { Concern } from "./skinSurvey";

export type Ingredient = {
  id: string;
  inci_name: string;
  common_name: string;
  also_known_as?: readonly string[];
  category: readonly string[];
  benefits: readonly string[];
  skin_types: readonly string[];
  irritancy: "low" | "medium" | "high";
  pregnancy_safe: "safe" | "caution" | "avoid";
  time_of_use: "AM" | "PM" | "AM/PM";
  evidence_level: "strong" | "moderate" | "limited";
  avoid_with?: readonly string[];
};

export type Compatibility = {
  groups: Record<string, readonly string[]>;
  rules: readonly { a: string; b: string; severity: "avoid" | "caution" | "good" | "great" | "essential" }[];
};

export type Review = {
  approved: boolean;
  reviewer: string | null;
  date: string | null;
  studyLinks: readonly string[];
  approvedWording: string | null;
};
export type IngredientReview = Review & { approvedConcerns: readonly Concern[] };
export type ProductReview = Review & {
  name: string;
  fullFormulaVerified: boolean;
  ingredients: readonly string[];
  targetIngredientId: string;
  priceUSD: number;
};
export type Catalog = {
  ingredients: readonly Ingredient[];
  compatibility: Compatibility;
  mapping: Record<Concern, readonly string[]>;
  reviews: {
    ingredients: Partial<Record<string, IngredientReview>>;
    concerns: Partial<Record<Concern, Review>>;
    products: readonly ProductReview[];
  };
};

// The pinned source files are schema-checked by the dataset tests.
export const catalog: Catalog = {
  ingredients: sourceIngredients as Ingredient[],
  compatibility: sourceRules as Compatibility,
  mapping,
  reviews,
};
