import { useState } from "react";
import { View } from "react-native";
import { Button, Card, Copy, Icon, IconButton, Screen, styles, useTheme } from "../../src/components/ui";
import { useToday } from "../../src/components/useToday";
import { usePlanner } from "../../src/data/context";
import { addDays, formatDay, type Day } from "../../src/domain/dates";
import { streak, weeklyProgress } from "../../src/domain/progress";

export default function ProgressScreen() {
  const { data } = usePlanner();
  const theme = useTheme();
  const today = useToday();
  const [selected, setSelected] = useState<Day>();
  const anchor = selected ?? today;
  const summary = weeklyProgress(data, anchor);
  const run = streak(data, today);

  return <Screen>
    <View style={styles.row}>
      <Copy kind="title" accessibilityRole="header" style={{ flex: 1 }}>Progress</Copy>
      <Button label="This week" tone="secondary" onPress={() => setSelected(undefined)} />
    </View>
    <Card>
      <View style={styles.row}>
        <IconButton label="Previous week" name="chevron-left" onPress={() => setSelected(addDays(anchor, -7))} />
        <Copy kind="label" style={{ textAlign: "center", flexShrink: 1 }}>Week of {formatDay(summary.days[0].day, { month: "long", day: "numeric", year: "numeric" })}</Copy>
        <IconButton label="Next week" name="chevron-right" onPress={() => setSelected(addDays(anchor, 7))} />
      </View>
      <Copy kind="heading">{summary.total ? `${summary.checked} of ${summary.total} steps checked off` : "No routines this week"}</Copy>
      <Copy kind="muted">{summary.completeDays} {summary.completeDays === 1 ? "day" : "days"} with all planned steps complete</Copy>
      <View style={{ flexDirection: "row", justifyContent: "space-around", gap: 6, paddingVertical: 8 }}>
        {summary.days.map(day => <View key={day.day} accessible
          accessibilityLabel={`${formatDay(day.day, { weekday: "long" })}, ${day.status}, ${day.checked} of ${day.total} steps`}
          style={{ flex: 1, maxWidth: 38, alignItems: "center", gap: 6 }}>
          <View style={{ height: 48, width: "78%", overflow: "hidden", borderRadius: 8, backgroundColor: theme.soft, justifyContent: "flex-end" }}>
            <View style={{ height: day.total ? 48 * day.checked / day.total : 0, backgroundColor: theme.green }} />
          </View>
          <Copy kind="muted">{formatDay(day.day, { weekday: "narrow" })}</Copy>
        </View>)}
      </View>
    </Card>
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Icon name="activity" color={theme.accent} />
        <Copy kind="heading" accessibilityRole="header">Current streak</Copy>
      </View>
      <Copy>{run ? `${run} planned ${run === 1 ? "day" : "days"} complete` : "Ready whenever you are."}</Copy>
      <Copy kind="muted">Days without a routine don’t interrupt your streak.</Copy>
    </Card>
  </Screen>;
}
