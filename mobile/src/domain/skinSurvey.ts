export const concernLabels = {
  dryness: "Dryness",
  "large-pores": "Large-looking pores",
  breakouts: "Breakouts",
  oiliness: "Oiliness",
  "uneven-tone": "Uneven tone",
  "dark-spots": "Dark spots",
  "fine-lines": "Fine lines",
  firmness: "Firmness",
  redness: "Redness",
  texture: "Texture",
} as const;

export type Concern = keyof typeof concernLabels;
export type Age = "under18" | "18-24" | "25-34" | "35-44" | "45-54" | "55-plus";
export type SkinType = "oily" | "dry" | "combination" | "normal" | "unsure";
export type Sensitivity = "low" | "medium" | "high" | "unsure";
export type Pregnancy = "yes" | "pregnant" | "trying" | "breastfeeding" | "no" | "private";
export type Disclosure = "none" | "listed" | "private";
export type Texture = "watery" | "milky" | "gel" | "rich" | "no-preference";
export type Length = "2-3" | "4-5" | "6-plus" | "simple" | "one-extra";
export type Budget = "under25" | "25-34" | "35-44" | "45-plus" | "25-50" | "over50" | "no-preference";
export type Allergy = "none" | "fragrance" | "salicylates" | "other";
export type CurrentProduct = "cleanser" | "essence" | "serum" | "moisturizer" | "sunscreen" | "nothing";
export type CurrentActive = "retinoid" | "aha-bha" | "benzoyl-peroxide" | "vitamin-c" | "prescription" | "none" | "unsure";

export type SurveyAnswers = {
  age?: Age;
  skinType?: SkinType;
  sensitivity?: Sensitivity;
  concerns: Concern[];
  pregnancy?: Pregnancy;
  allergies?: Allergy[];
  products?: CurrentProduct[];
  currentActives?: CurrentActive[];
  sunscreenUse?: "daily" | "sometimes" | "rarely";
  textures?: Texture[];
  // Legacy answers remain readable for completed nine-question profiles.
  avoidStatus?: Disclosure;
  avoid: string;
  currentStatus?: Disclosure;
  actives: string;
  prescriptions: string;
  medical?: "yes" | "no" | "unsure" | "private";
  texture?: Texture | "lightweight";
  length?: Length;
  budget?: Budget;
};

export type SurveyProfile = { consentVersion: 1; consentedAt: string; answers: SurveyAnswers };

export function emptySurvey(): SurveyAnswers {
  return { concerns: [], avoid: "", actives: "", prescriptions: "" };
}


export function toggleExclusive<T>(selected: readonly T[], item: T, exclusive: readonly NoInfer<T>[]): T[] {
  if (selected.includes(item)) return selected.filter(value => value !== item);
  if (exclusive.includes(item)) return [item];
  return [...selected.filter(value => !exclusive.includes(value)), item];
}
