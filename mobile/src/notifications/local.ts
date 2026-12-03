// Load the SDK’s local APIs without initializing its remote push registration entry point.
import { cancelScheduledNotificationAsync } from "expo-notifications/build/cancelScheduledNotificationAsync";
import { dismissNotificationAsync } from "expo-notifications/build/dismissNotificationAsync";
import { getAllScheduledNotificationsAsync } from "expo-notifications/build/getAllScheduledNotificationsAsync";
import { AndroidImportance } from "expo-notifications/build/NotificationChannelManager.types";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-notifications/build/NotificationPermissions";
import { IosAuthorizationStatus, type NotificationPermissionsStatus } from "expo-notifications/build/NotificationPermissions.types";
import { SchedulableTriggerInputTypes } from "expo-notifications/build/Notifications.types";
import { setNotificationHandler } from "expo-notifications/build/NotificationsHandler";
import { scheduleNotificationAsync } from "expo-notifications/build/scheduleNotificationAsync";
import { setNotificationChannelAsync } from "expo-notifications/build/setNotificationChannelAsync";
import { Platform } from "react-native";
import { changeReminder, type ReminderDriver } from "../domain/reminders";
import { periods, type Period, type Reminder } from "../domain/routines";

const channel = "routine-reminders";
const identifier = (period: Period) => `marbeska-routine-${period}`;
let queue = Promise.resolve();

function serialize(work: () => Promise<void>) {
  const task = queue.then(work);
  queue = task.catch(() => {});
  return task;
}

function permitted(status: NotificationPermissionsStatus) {
  if (Platform.OS !== "ios") return status.granted;
  const ios = status.ios?.status;
  return ios === IosAuthorizationStatus.AUTHORIZED ||
    ios === IosAuthorizationStatus.PROVISIONAL ||
    ios === IosAuthorizationStatus.EPHEMERAL;
}

function scheduleKey(reminder: Reminder) {
  const now = new Date();
  return `${reminder.hour}:${reminder.minute}/${Intl.DateTimeFormat().resolvedOptions().timeZone}/${now.getTimezoneOffset()}`;
}

export function presentReminders() {
  setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: Platform.OS === "android", shouldSetBadge: false }),
  });
}

const driver: ReminderDriver = {
  async isAllowed(request) {
    if (request && Platform.OS === "android") {
      await setNotificationChannelAsync(channel, {
        name: "Routine reminders",
        importance: AndroidImportance.DEFAULT,
        sound: null,
      });
    }
    const status = await getPermissionsAsync();
    if (permitted(status)) return true;
    if (!request || !status.canAskAgain) return false;
    return permitted(await requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: false, allowBadge: false },
    }));
  },
  async apply(period, reminder) {
    const id = identifier(period);
    if (!reminder.enabled) {
      await cancelScheduledNotificationAsync(id);
      return;
    }
    await scheduleNotificationAsync({
      identifier: id,
      content: {
        title: period === "AM" ? "Morning routine" : "Evening routine",
        body: "A moment for your routine, whenever you’re ready.",
        data: { scheduleKey: scheduleKey(reminder) },
      },
      trigger: { type: SchedulableTriggerInputTypes.DAILY, hour: reminder.hour, minute: reminder.minute, channelId: channel },
    });
  },
};

export function updateReminder(period: Period, before: Reminder, after: Reminder, persist: () => Promise<void>) {
  return serialize(() => changeReminder(driver, period, before, after, persist));
}

async function reconcile(reminders: Record<Period, Reminder>) {
  const scheduled = await getAllScheduledNotificationsAsync();
  const hasPermission = periods.some(period => reminders[period].enabled) && await driver.isAllowed(false);
  for (const period of periods) {
    const reminder = reminders[period];
    const existing = scheduled.find(item => item.identifier === identifier(period));
    if (reminder.enabled && hasPermission) {
      if (existing?.content.data?.scheduleKey !== scheduleKey(reminder)) await driver.apply(period, reminder);
    } else if (existing) {
      await driver.apply(period, { ...reminder, enabled: false });
    }
  }
}

export function syncReminders(getSettings: () => Record<Period, Reminder>) {
  return serialize(() => reconcile(getSettings()));
}

export function clearReminders(before: Record<Period, Reminder>, persist: () => Promise<void>) {
  return serialize(async () => {
    try {
      for (const period of periods) {
        await driver.apply(period, { ...before[period], enabled: false });
        await dismissNotificationAsync(identifier(period));
      }
      await persist();
    } catch (error) {
      await reconcile(before).catch(() => {});
      throw error;
    }
  });
}
