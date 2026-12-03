import type { Day } from "./dates";
import { addStep, periods, type Period, type PlannerData, type StepType } from "./routines";

export const starter: Record<Period, readonly StepType[]> = {
  AM: ["cleanser", "essence", "moisturizer", "sunscreen"],
  PM: ["cleanser", "essence", "moisturizer"],
};

export function addStarter(data: PlannerData, day: Day) {
  if (data.segments.length) return;
  for (const period of periods) {
    for (const type of starter[period]) {
      addStep(data, day, period, { type, name: type[0].toUpperCase() + type.slice(1), brand: "", note: "" }, { kind: "daily" });
    }
  }
}
