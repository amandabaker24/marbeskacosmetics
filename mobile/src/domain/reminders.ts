import type { Period, Reminder } from "./routines";

export interface ReminderDriver {
  isAllowed(request: boolean): Promise<boolean>;
  apply(period: Period, reminder: Reminder): Promise<void>;
}

export class ReminderPermissionError extends Error {}

export async function changeReminder(
  driver: ReminderDriver,
  period: Period,
  before: Reminder,
  after: Reminder,
  persist: () => Promise<void>,
) {
  const changedSchedule = before.enabled || after.enabled;
  if (after.enabled && !(await driver.isAllowed(!before.enabled))) throw new ReminderPermissionError();

  try {
    if (changedSchedule) await driver.apply(period, after);
    await persist();
  } catch (error) {
    if (changedSchedule) await driver.apply(period, before).catch(() => {});
    throw error;
  }
}
