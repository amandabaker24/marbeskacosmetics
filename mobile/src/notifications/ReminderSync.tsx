import { useEffect } from "react";
import { AppState } from "react-native";
import { usePlanner } from "../data/context";
import { presentReminders, syncReminders } from "./local";

export function ReminderSync() {
  const { getSnapshot } = usePlanner();
  useEffect(() => {
    presentReminders();
    const refresh = () => { void syncReminders(() => getSnapshot().preferences.reminders).catch(() => {}); };
    refresh();
    const listener = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    return () => listener.remove();
  }, [getSnapshot]);
  return null;
}
