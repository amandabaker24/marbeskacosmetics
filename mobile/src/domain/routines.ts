import { addDays, weekday, type Day } from "./dates";
import type { SurveyProfile } from "./skinSurvey";

export const stepTypes = ["cleanser", "essence", "serum", "moisturizer", "sunscreen", "other"] as const;
export type StepType = typeof stepTypes[number];
export const periods = ["AM", "PM"] as const;
export type Period = typeof periods[number];
export type Rule = { kind: "daily" | "once" } | { kind: "weekdays"; days: number[] };
export type Scope = "day" | "future" | "all";
export type StepDetails = { type: StepType; name: string; brand: string; note: string };
export type Segment = { id: string; stepId: string; period: Period; start: Day; end?: Day; details: StepDetails; rule: Rule };
export type Override = { id: string; stepId: string; day: Day; details: StepDetails | null };
export type DayOrder = { id: string; steps: string[] };
export type Completion = { id: string; stepId: string; day: Day };
export type Product = { id: string; type: StepType; name: string; brand: string };
export type Reminder = { enabled: boolean; hour: number; minute: number };
export type Preferences = { onboarded: boolean; nextId: number; reminders: Record<Period, Reminder> };
export type PlannerData = {
  segments: Segment[];
  overrides: Override[];
  orders: DayOrder[];
  completions: Completion[];
  products: Product[];
  preferences: Preferences;
  skinSurvey: SurveyProfile | null;
};
export type Occurrence = { stepId: string; period: Period; segment: Segment; details: StepDetails; done: boolean };

export function emptyPlanner(sample = false): PlannerData {
  return {
    segments: [], overrides: [], orders: [], completions: [], skinSurvey: null,
    products: sample ? [{ id: "fountain", type: "essence", name: "The Fountain Essence", brand: "Marbeska" }] : [],
    preferences: {
      onboarded: false, nextId: 1,
      reminders: {
        AM: { enabled: false, hour: 8, minute: 0 },
        PM: { enabled: false, hour: 20, minute: 0 },
      },
    },
  };
}

export function nextId(data: PlannerData) {
  return String(data.preferences.nextId++);
}

export function matches(segment: Segment, day: Day) {
  if (day < segment.start || (segment.end && day > segment.end)) return false;
  const { rule } = segment;
  switch (rule.kind) {
    case "once": return day === segment.start;
    case "daily": return true;
    case "weekdays": return rule.days.includes(weekday(day));
  }
}

function stepDay(stepId: string, day: Day) {
  return `${stepId}:${day}`;
}

export function routine(data: PlannerData, day: Day, period: Period): Occurrence[] {
  const order = data.orders.find(item => item.id === `${day}:${period}`)?.steps ?? [];
  const positions = new Map(order.map((id, index) => [id, index]));
  const exceptions = new Map(data.overrides.filter(item => item.day === day).map(item => [item.stepId, item.details]));
  const completed = new Set(data.completions.filter(item => item.day === day).map(item => item.stepId));
  return data.segments.flatMap(segment => {
    if (segment.period !== period) return [];
    const hasOverride = exceptions.has(segment.stepId) && segment.start <= day && (!segment.end || day <= segment.end);
    if (!hasOverride && !matches(segment, day)) return [];
    const details = hasOverride ? exceptions.get(segment.stepId) : segment.details;
    if (!details) return [];
    return [{ stepId: segment.stepId, period, segment, details, done: completed.has(segment.stepId) }];
  }).sort((a, b) =>
    (positions.get(a.stepId) ?? Infinity) - (positions.get(b.stepId) ?? Infinity) || Number(a.stepId) - Number(b.stepId),
  );
}

export function addStep(data: PlannerData, day: Day, period: Period, details: StepDetails, rule: Rule) {
  const id = nextId(data);
  data.segments.push({ id, stepId: id, period, start: day, end: rule.kind === "once" ? day : undefined, details, rule });
  return id;
}

export function changeStep(data: PlannerData, occurrence: Occurrence, day: Day, scope: Scope, details: StepDetails | null, rule: Rule) {
  const { stepId, period } = occurrence;
  if (scope === "day") {
    const id = stepDay(stepId, day);
    data.overrides = data.overrides.filter(item => item.id !== id);
    data.overrides.push({ id, stepId, day, details });
    return;
  }

  if (scope === "future") {
    data.segments = data.segments.flatMap(segment => {
      if (segment.stepId !== stepId || (segment.end && segment.end < day)) return [segment];
      if (segment.start >= day) return [];
      return [{ ...segment, end: addDays(day, -1) }];
    });
    data.overrides = data.overrides.filter(item => item.stepId !== stepId || item.day < day || (details !== null && item.details === null));
    if (details) {
      data.segments.push({ id: nextId(data), stepId, period, start: day, end: rule.kind === "once" ? day : undefined, details, rule });
    }
    return;
  }

  if (details && rule.kind !== "once") {
    const series = data.segments.filter(segment => segment.stepId === stepId).sort((a, b) => a.start.localeCompare(b.start));
    const updated = new Map(series.map((segment, index) => {
      const next = series[index + 1];
      const end = segment.rule.kind === "once" ? (next ? addDays(next.start, -1) : undefined) : segment.end;
      return [segment.id, { ...segment, details, rule, end }] as const;
    }));
    data.segments = data.segments.map(segment => updated.get(segment.id) ?? segment);
    data.overrides = data.overrides.filter(item => item.stepId !== stepId || item.details === null);
    return;
  }

  data.segments = data.segments.filter(item => item.stepId !== stepId);
  data.overrides = data.overrides.filter(item => item.stepId !== stepId);
  if (details) data.segments.push({ id: nextId(data), stepId, period, start: day, end: day, details, rule });
  else data.completions = data.completions.filter(item => item.stepId !== stepId);
}

export function reorder(data: PlannerData, day: Day, period: Period, stepId: string, offset: -1 | 1) {
  const steps = routine(data, day, period).map(item => item.stepId);
  const index = steps.indexOf(stepId);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= steps.length) return;
  [steps[index], steps[target]] = [steps[target], steps[index]];
  const id = `${day}:${period}`;
  data.orders = data.orders.filter(item => item.id !== id);
  data.orders.push({ id, steps });
}

export function copyRoutines(data: PlannerData, source: Day, targets: Day[]) {
  const snapshots = periods.map(period => [period, routine(data, source, period)] as const);
  for (const day of new Set(targets)) {
    if (day === source) continue;
    for (const [period, steps] of snapshots) {
      const order = routine(data, day, period).map(item => item.stepId);
      for (const step of steps) order.push(addStep(data, day, period, step.details, { kind: "once" }));
      const id = `${day}:${period}`;
      data.orders = data.orders.filter(item => item.id !== id);
      data.orders.push({ id, steps: order });
    }
  }
}

export function toggleCompletion(data: PlannerData, day: Day, period: Period, stepId: string) {
  const step = routine(data, day, period).find(item => item.stepId === stepId);
  if (!step) return;
  const id = stepDay(stepId, day);
  if (step.done) data.completions = data.completions.filter(item => item.id !== id);
  else data.completions.push({ id, stepId, day });
}
