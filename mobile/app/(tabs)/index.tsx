import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { usePlanner } from "../../src/data/context";
import { addDays, formatDay, weekOf, type Day } from "../../src/domain/dates";
import { addStep, changeStep, copyRoutines, periods, reorder, routine, toggleCompletion, type Occurrence, type Period } from "../../src/domain/routines";
import { addStarter } from "../../src/domain/starter";
import { dayProgress } from "../../src/domain/progress";
import { CopySheet } from "../../src/components/CopySheet";
import { StepEditor } from "../../src/components/StepEditor";
import { Button, Card, Copy, Icon, IconButton, Screen, styles, useTheme } from "../../src/components/ui";
import { useToday } from "../../src/components/useToday";

export default function RoutineScreen() {
  const router = useRouter();
  const { data, save } = usePlanner();
  const theme = useTheme();
  const today = useToday();
  const [selected, setSelected] = useState<Day>();
  const day = selected ?? today;
  const dates = weekOf(day);
  const progress = dayProgress(data, day);
  const [editor, setEditor] = useState<{ day: Day; period: Period; occurrence?: Occurrence }>();
  const [copy, setCopy] = useState<Day>();
  const [ordering, setOrdering] = useState<Period>();
  const [error, setError] = useState(false);
  const [starting, setStarting] = useState(false);

  function select(value?: Day) {
    setSelected(value);
    setOrdering(undefined);
    setError(false);
  }

  function move(period: Period, step: Occurrence, direction: -1 | 1) {
    setError(false);
    void save(state => reorder(state, day, period, step.stepId, direction)).catch(() => setError(true));
  }

  return <Screen>
    <Copy kind="wordmark" style={{ color: theme.accent }}>MARBESKA</Copy>
    <View style={styles.row}>
      <Copy kind="title" accessibilityRole="header" style={{ flex: 1 }}>Your routine</Copy>
      <Button label="Today" tone="secondary" onPress={() => select()} />
    </View>
    <View style={{ alignSelf: "flex-start" }}>
      <Button label={data.skinSurvey ? "View skin survey plan" : "Take the skin survey"} icon="clipboard" tone="secondary" onPress={() => router.push("/skin-survey")} />
    </View>
    <Card style={{ paddingHorizontal: 9, gap: 6 }}>
      <View style={styles.row}>
        <IconButton label="Previous week" name="chevron-left" onPress={() => select(addDays(day, -7))} />
        <Copy kind="label" style={{ textAlign: "center", flexShrink: 1 }}>
          {formatDay(dates[0], { month: "short", day: "numeric" })} – {formatDay(dates[6], { month: "short", day: "numeric", year: "numeric" })}
        </Copy>
        <IconButton label="Next week" name="chevron-right" onPress={() => select(addDays(day, 7))} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        {dates.map(date => {
          const { status } = dayProgress(data, date);
          const marker = status === "Complete" ? theme.green : status === "Partial" ? theme.accent : theme.line;
          return <Pressable key={date} accessibilityRole="button" accessibilityState={{ selected: date === day }}
            accessibilityLabel={`${formatDay(date, { weekday: "long", month: "long", day: "numeric" })}${date === today ? ", today" : ""}, ${status}`}
            onPress={() => select(date)}
            style={{ flex: 1, minWidth: 44, minHeight: 67, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 13,
              borderWidth: date === today ? 1 : 0, borderColor: theme.accent, backgroundColor: date === day ? theme.soft : "transparent" }}>
            <Copy kind="muted" maxFontSizeMultiplier={1.15}>{formatDay(date, { weekday: "short" })}</Copy>
            <Copy kind="label" style={{ color: date === today ? theme.accent : theme.ink }}>{formatDay(date, { day: "numeric" })}</Copy>
            <View style={{ height: 13, justifyContent: "center" }}>
              {status === "Complete" ? <Icon name="check" size={12} color={marker} /> :
                status === "Partial" ? <View style={{ width: 9, height: 3, borderRadius: 2, backgroundColor: marker }} /> :
                  status === "Not started" ? <View style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: theme.muted }} /> : null}
            </View>
          </Pressable>;
        })}
      </ScrollView>
    </Card>
    <View style={{ gap: 3 }}>
      <Copy kind="heading" accessibilityRole="header">{formatDay(day, { weekday: "long", month: "long", day: "numeric" })}</Copy>
      <Copy kind="muted" accessibilityLiveRegion="polite">{progress.total ? `${progress.status} · ${progress.checked} of ${progress.total} steps` : progress.status}</Copy>
    </View>
    {error && <Copy kind="error" accessibilityRole="alert">The change couldn’t be saved. Try again.</Copy>}
    {!data.segments.length && <Button label="Use starter routine" tone="secondary" icon="plus" disabled={starting} onPress={() => {
      setError(false);
      setStarting(true);
      void save(state => addStarter(state, day)).catch(() => setError(true)).finally(() => setStarting(false));
    }} />}
    {periods.map(period => {
      const steps = routine(data, day, period);
      const title = period === "AM" ? "Morning" : "Evening";
      return <Card key={period}>
        <View style={styles.row}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
            <Icon name={period === "AM" ? "sun" : "moon"} color={theme.accent} />
            <Copy kind="heading" accessibilityRole="header">{title}</Copy>
          </View>
          <IconButton label={`Add ${title.toLowerCase()} step`} name="plus" onPress={() => setEditor({ day, period })} />
        </View>
        {!steps.length && <Copy kind="muted">Add a step when you’re ready.</Copy>}
        {steps.map((step, index) => <View key={step.stepId} style={[styles.row, { borderTopWidth: 1, borderColor: theme.line, paddingTop: 6 }]}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel={step.details.name} accessibilityState={{ checked: step.done }}
            onPress={() => {
              setError(false);
              void save(state => toggleCompletion(state, day, period, step.stepId)).catch(() => setError(true));
            }}
            style={{ width: 44, minHeight: 48, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "center", borderRadius: 8,
              borderWidth: 1, borderColor: step.done ? theme.green : theme.muted, backgroundColor: step.done ? theme.greenSoft : "transparent" }}>
              {step.done && <Icon name="check" size={16} color={theme.green} />}
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${step.details.name}`} onPress={() => setEditor({ day, period, occurrence: step })} style={{ flex: 1, minHeight: 48, justifyContent: "center" }}>
            <Copy>{step.details.name}</Copy>
            <Copy kind="muted">{[step.details.type, step.details.brand].filter(Boolean).join(" · ")}</Copy>
            {!!step.details.note && <Copy kind="muted">{step.details.note}</Copy>}
          </Pressable>
          {ordering === period ? <>
            <IconButton label={`Move ${step.details.name} up`} name="arrow-up" disabled={index === 0} onPress={() => move(period, step, -1)} />
            <IconButton label={`Move ${step.details.name} down`} name="arrow-down" disabled={index === steps.length - 1} onPress={() => move(period, step, 1)} />
          </> : <IconButton label={`Edit ${step.details.name}`} name="more-horizontal" onPress={() => setEditor({ day, period, occurrence: step })} />}
        </View>)}
        {steps.length > 1 && <Button label={ordering === period ? "Done reordering" : "Reorder steps"} tone="quiet"
          onPress={() => setOrdering(ordering === period ? undefined : period)} />}
      </Card>;
    })}
    {periods.some(period => routine(data, day, period).length > 0) &&
      <Button label="Copy routines to other days" icon="copy" tone="secondary" onPress={() => setCopy(day)} />}
    {editor && <StepEditor products={data.products} day={editor.day} occurrence={editor.occurrence}
      repeatEdit={data.segments.some(segment => segment.stepId === editor.occurrence?.stepId && segment.rule.kind !== "once")} onClose={() => setEditor(undefined)}
      onSave={(details, rule, scope) => save(state => {
        if (editor.occurrence) changeStep(state, editor.occurrence, editor.day, scope, details, rule);
        else if (details) addStep(state, editor.day, editor.period, details, rule);
      })} />}
    {copy && <CopySheet day={copy} onClose={() => setCopy(undefined)} onCopy={targets => save(state => copyRoutines(state, copy, targets))} />}
  </Screen>;
}
