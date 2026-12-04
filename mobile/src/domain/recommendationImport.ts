import { addDays, type Day } from "./dates";
import type { RecommendationStep } from "./recommendations";
import { addStep, periods as allPeriods, type Period, type PlannerData, type Rule, type Segment, type StepType } from "./routines";

const basicTypes: ReadonlySet<StepType> = new Set(["cleanser", "moisturizer", "sunscreen"]);

export class RoutineImportError extends Error {}

function upcoming(data: PlannerData, day: Day, periods: ReadonlySet<Period>) {
  return data.segments.filter(segment => periods.has(segment.period) && (!segment.end || segment.end >= day));
}

export function importSignature(data: PlannerData, day: Day, steps: readonly RecommendationStep[]) {
  const segments = upcoming(data, day, new Set(steps.map(step => step.period)));
  const ids = new Set(segments.map(segment => segment.stepId));
  const overrides = data.overrides.filter(item => item.day >= day && ids.has(item.stepId));
  return JSON.stringify([
    segments.sort((a, b) => a.id.localeCompare(b.id)),
    overrides.sort((a, b) => a.id.localeCompare(b.id)),
  ]);
}

function sameRule(a: Rule, b: Rule) {
  if (a.kind !== b.kind) return false;
  if (a.kind === "weekdays" && b.kind === "weekdays") {
    return a.days.length === b.days.length && a.days.every(day => b.days.includes(day));
  }
  return true;
}

function ratedSunscreen(name: string) {
  const rating = name.match(/\bspf\s*(\d+)/i);
  return /broad[- ]spectrum/i.test(name) && !!rating && Number(rating[1]) >= 30;
}

function alreadyPlanned(data: PlannerData, segment: Segment, day: Day, step: RecommendationStep) {
  if (segment.start > day || segment.end || segment.period !== step.period || segment.details.type !== step.details.type ||
    data.overrides.some(item => item.stepId === segment.stepId && item.day >= day)) return false;
  if (!step.ingredientId && basicTypes.has(step.details.type) && segment.rule.kind === "daily") return true;
  if (step.rule.kind === "once") return false;
  return sameRule(segment.rule, step.rule)
    && segment.details.name.trim().toLowerCase() === step.details.name.trim().toLowerCase()
    && segment.details.brand.trim().toLowerCase() === step.details.brand.trim().toLowerCase();
}

export function importRecommendation(
  data: PlannerData, day: Day, steps: readonly RecommendationStep[], replacement?: { confirmedSignature: string },
) {
  if (!steps.length) throw new RoutineImportError("Choose at least one step to add.");
  if (steps.some(step => step.ingredientId && step.unreviewed !== false)) {
    throw new RoutineImportError("Remove the unreviewed preview ingredient before adding this plan.");
  }
  const activeSteps = steps.filter(step => step.ingredientId);
  if (activeSteps.length > 1) throw new RoutineImportError("Import at most one new ingredient step.");
  const periods = new Set(steps.map(step => step.period));
  const existing = upcoming(data, day, periods);
  const toAdd = replacement ? steps : steps.filter(step => !existing.some(segment => alreadyPlanned(data, segment, day, step)));
  if (replacement && replacement.confirmedSignature !== importSignature(data, day, steps)) {
    throw new RoutineImportError("The calendar changed. Review and confirm the replacement again.");
  }
  if (toAdd.some(step => step.ingredientId)) {
    const sunscreen = steps.find(step => step.period === "AM" && step.details.type === "sunscreen"
      && step.rule.kind === "daily" && ratedSunscreen(step.details.name));
    if (!sunscreen || (!toAdd.includes(sunscreen) && !existing.some(segment =>
      ratedSunscreen(segment.details.name) && alreadyPlanned(data, segment, day, sunscreen)))) {
      throw new RoutineImportError("Keep a daily broad-spectrum SPF 30+ step in the plan. If another sunscreen is on your calendar, check and update its label first.");
    }
    const retainedPeriods = new Set(allPeriods.filter(period => !replacement || !periods.has(period)));
    if (upcoming(data, day, retainedPeriods).some(segment => !basicTypes.has(segment.details.type))) {
      throw new RoutineImportError("The calendar already has optional steps. Leave the new ingredient out, or review an explicit replacement.");
    }
  }

  if (replacement) {
    const affected = new Set(existing.map(segment => segment.id));
    const stepIds = new Set(existing.map(segment => segment.stepId));
    data.segments = data.segments.flatMap(segment => {
      if (!affected.has(segment.id)) return [segment];
      return segment.start < day ? [{ ...segment, end: addDays(day, -1) }] : [];
    });
    data.overrides = data.overrides.filter(item => item.day < day || !stepIds.has(item.stepId));
    data.completions = data.completions.filter(item => item.day < day || !stepIds.has(item.stepId));
  }
  for (const step of toAdd) addStep(data, day, step.period, step.details, step.rule);
  return toAdd.length;
}
