import { useState } from "react";
import { View } from "react-native";
import { addDays, formatDay, weekOf, type Day } from "../domain/dates";
import { Button, Choice, Copy, IconButton, Sheet, styles } from "./ui";

export function CopySheet({ day, onClose, onCopy }: { day: Day; onClose: () => void; onCopy: (days: Day[]) => Promise<void> }) {
  const [anchor, setAnchor] = useState(day);
  const [targets, setTargets] = useState<Day[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const dates = weekOf(anchor);
  async function copy() {
    setBusy(true);
    setError(false);
    try { await onCopy(targets); onClose(); }
    catch { setError(true); setBusy(false); }
  }
  return <Sheet title="Copy routines" onClose={onClose}>
    <Copy kind="muted">Add copies of your morning and evening steps to the dates you choose.</Copy>
    <View style={styles.row}>
      <IconButton label="Previous week" name="chevron-left" onPress={() => setAnchor(addDays(anchor, -7))} />
      <Copy kind="label">Week of {formatDay(dates[0], { month: "long", day: "numeric", year: "numeric" })}</Copy>
      <IconButton label="Next week" name="chevron-right" onPress={() => setAnchor(addDays(anchor, 7))} />
    </View>
    <View style={styles.wrap}>{dates.filter(date => date !== day).map(date => <Choice key={date}
      label={formatDay(date, { weekday: "short", month: "short", day: "numeric" })} selected={targets.includes(date)}
      onPress={() => setTargets(values => values.includes(date) ? values.filter(value => value !== date) : [...values, date])} />)}</View>
    {error && <Copy kind="error" accessibilityRole="alert">The routines couldn’t be copied. Try again.</Copy>}
    <Button label={targets.length ? `Copy to ${targets.length} ${targets.length === 1 ? "day" : "days"}` : "Choose days to copy to"}
      disabled={!targets.length || busy} onPress={() => void copy()} />
  </Sheet>;
}
