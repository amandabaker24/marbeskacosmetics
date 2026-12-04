import { addDays, weekOf, type Day } from "./dates";
import { periods, routine, type PlannerData } from "./routines";

export function dayProgress(data: PlannerData, day: Day) {
  const steps = periods.flatMap(period => routine(data, day, period));
  const total = steps.length;
  const checked = steps.filter(step => step.done).length;
  const status = total === 0 ? "No routine" : checked === 0 ? "Not started" : checked === total ? "Complete" : "Partial";
  return { day, total, checked, status };
}

export function weeklyProgress(data: PlannerData, anchor: Day) {
  const days = weekOf(anchor).map(day => dayProgress(data, day));
  return {
    days,
    checked: days.reduce((sum, day) => sum + day.checked, 0),
    total: days.reduce((sum, day) => sum + day.total, 0),
    completeDays: days.filter(day => day.status === "Complete").length,
  };
}

export function streak(data: PlannerData, today: Day) {
  const earliest = data.segments.reduce((day, segment) => segment.start < day ? segment.start : day, today);
  let count = 0;
  for (let day = today; day >= earliest; day = addDays(day, -1)) {
    const { total, checked } = dayProgress(data, day);
    if (!total) continue;
    if (checked === total) count++;
    else if (day !== today) break;
  }
  return count;
}
