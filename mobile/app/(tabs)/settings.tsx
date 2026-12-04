import { useRouter } from "expo-router";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Alert, Linking, Platform, Switch, View } from "react-native";
import { Button, Card, Copy, Icon, Screen, Sheet, styles, useTheme } from "../../src/components/ui";
import { usePlanner } from "../../src/data/context";
import { ReminderPermissionError } from "../../src/domain/reminders";
import { emptyPlanner, periods, type Period, type Reminder } from "../../src/domain/routines";
import { clearReminders, updateReminder } from "../../src/notifications/local";

function clockDate(reminder: Reminder) {
  return new Date(2000, 0, 15, reminder.hour, reminder.minute);
}

export default function SettingsScreen() {
  const router = useRouter();
  const { data, save } = usePlanner();
  const theme = useTheme();
  const { reminders } = data.preferences;
  const [editing, setEditing] = useState<{ period: Period; time: Date }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resetError, setResetError] = useState(false);
  const [blocked, setBlocked] = useState(false);

  async function update(period: Period, value: Reminder) {
    if (busy) return false;
    setError("");
    setBlocked(false);
    setBusy(true);
    try {
      await updateReminder(period, reminders[period], value, () => save(state => { state.preferences.reminders[period] = value; }));
      return true;
    } catch (cause) {
      const denied = cause instanceof ReminderPermissionError;
      setBlocked(denied);
      setError(denied ? "Allow notifications in device settings, then try again." : "The reminder couldn’t be updated. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function pickTime(period: Period) {
    const time = clockDate(reminders[period]);
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: time, mode: "time",
        onChange: (event, value) => { if (event.type === "set" && value) void update(period, { ...reminders[period], hour: value.getHours(), minute: value.getMinutes() }); },
        onError: () => setError("The time picker couldn’t open. Try again."),
      });
    } else {
      setEditing({ period, time });
    }
  }

  function confirmDelete() {
    Alert.alert("Delete all app data?", "This clears your routines, checkoffs, product shelf, reminder settings, and survey answers from this device.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete all data", style: "destructive", onPress: () => {
        setResetError(false);
        setBusy(true);
        void clearReminders(reminders, () => save(state => { Object.assign(state, emptyPlanner()); }))
          .catch(() => setResetError(true)).finally(() => setBusy(false));
      } },
    ]);
  }

  return <Screen>
    <Copy kind="title" accessibilityRole="header">Settings</Copy>
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Icon name="bell" color={theme.accent} />
        <Copy kind="heading" accessibilityRole="header">Reminders</Copy>
      </View>
      <Copy kind="muted">Choose a daily time for each routine.</Copy>
      {periods.map(period => {
        const label = period === "AM" ? "Morning" : "Evening";
        const reminder = reminders[period];
        const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(clockDate(reminder));
        return <View key={period} style={{ gap: 5, paddingTop: 8, borderTopWidth: 1, borderColor: theme.line }}>
          <View style={styles.row}>
            <Copy kind="label">{label} reminder</Copy>
            <Switch accessibilityLabel={`${label} reminder`} value={reminder.enabled} disabled={busy} onValueChange={enabled => void update(period, { ...reminder, enabled })}
              trackColor={{ false: theme.line, true: theme.primary }} thumbColor={reminder.enabled ? theme.onAccent : theme.ink} />
          </View>
          <Button label={`Change ${label.toLowerCase()} time · ${time}`} tone="secondary" icon="clock" disabled={busy} onPress={() => pickTime(period)} />
        </View>;
      })}
      {!!error && !editing && <Copy kind="error" accessibilityRole="alert">{error}</Copy>}
      {blocked && <Button label="Open device settings" tone="quiet" onPress={() => {
        void Linking.openSettings().catch(() => setError("Open Settings on your device to allow notifications."));
      }} />}
    </Card>
    <Card>
      <Copy kind="heading" accessibilityRole="header">Your data</Copy>
      <Copy kind="muted">Marbeska stores your planner on this device.</Copy>
      {resetError && <Copy kind="error" accessibilityRole="alert">Your data couldn’t be deleted. Try again.</Copy>}
      <Button label={data.skinSurvey ? "Manage skin survey" : "Skin survey"} tone="secondary" icon="clipboard" onPress={() => router.push("/skin-survey")} />
      <Button label="Delete all data" tone="quiet" icon="trash-2" disabled={busy} onPress={confirmDelete} />
    </Card>
    <Card>
      <Button label="Open source licenses" tone="quiet" icon="file-text" onPress={() => router.push("/open-source-licenses")} />
    </Card>
    {editing && <Sheet title="Choose a time" onClose={() => { if (!busy) setEditing(undefined); }}>
      <DateTimePicker accessibilityLabel="Reminder time" value={editing.time} mode="time" display="spinner" themeVariant="dark"
        onChange={(event, time) => { if (event.type === "set" && time) setEditing({ ...editing, time }); }} />
      {!!error && <Copy kind="error" accessibilityRole="alert">{error}</Copy>}
      <Button label="Save time" disabled={busy} onPress={() => {
        const { period, time } = editing;
        void update(period, { ...reminders[period], hour: time.getHours(), minute: time.getMinutes() })
          .then(saved => { if (saved) setEditing(undefined); });
      }} />
    </Sheet>}
  </Screen>;
}
