import { strict as assert } from "node:assert";
import { test } from "node:test";
import { changeReminder, ReminderPermissionError, type ReminderDriver } from "../src/domain/reminders";

const off = { enabled: false, hour: 8, minute: 0 };
const on = { ...off, enabled: true };

test("notification permission is requested only when turning a reminder on", async () => {
  const calls: string[] = [];
  const driver: ReminderDriver = {
    isAllowed: async request => { calls.push(`permission:${request}`); return true; },
    apply: async (period, reminder) => { calls.push(`${period}:${reminder.enabled}:${reminder.hour}`); },
  };
  const persist = async () => { calls.push("saved"); };
  await changeReminder(driver, "AM", off, { ...off, hour: 9 }, persist);
  await changeReminder(driver, "AM", off, on, persist);
  await changeReminder(driver, "AM", on, { ...on, hour: 9 }, persist);
  await changeReminder(driver, "AM", on, off, persist);
  assert.deepEqual(calls, ["saved", "permission:true", "AM:true:8", "saved", "permission:false", "AM:true:9", "saved", "AM:false:8", "saved"]);
});

test("permission denial prevents persistence and a storage failure restores the previous schedule", async () => {
  let allowed = false;
  const scheduled: boolean[] = [];
  const driver: ReminderDriver = { isAllowed: async () => allowed, apply: async (_, reminder) => { scheduled.push(reminder.enabled); } };
  const fail = async () => { throw new Error("SQLite unavailable"); };
  await assert.rejects(changeReminder(driver, "PM", off, on, fail), ReminderPermissionError);
  assert.deepEqual(scheduled, []);
  allowed = true;
  await assert.rejects(changeReminder(driver, "PM", off, on, fail), /SQLite unavailable/);
  assert.deepEqual(scheduled, [true, false]);
});
