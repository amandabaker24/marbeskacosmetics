import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { usePlanner } from "../data/context";
import { addDays, formatDay, weekOf, type Day } from "../domain/dates";
import { importRecommendation, importSignature, RoutineImportError } from "../domain/recommendationImport";
import { recommend, type RecommendationStep } from "../domain/recommendations";
import { periods } from "../domain/routines";
import type { SurveyAnswers } from "../domain/skinSurvey";
import { Button, Card, Choice, Copy, Field, Sheet, styles } from "./ui";
import { useToday } from "./useToday";

function schedule(step: RecommendationStep, today: Day) {
  if (step.rule.kind !== "weekdays") return "Daily";
  const week = weekOf(today);
  return step.rule.days.map(day => formatDay(week[day], { weekday: "long" })).join(", ");
}

export function RecommendationResults({ answers, retake, onDelete }: {
  answers: SurveyAnswers; retake: () => void; onDelete: () => void;
}) {
  const { getSnapshot, save } = usePlanner();
  const today = useToday();
  const [preview, setPreview] = useState(false);
  const [editing, setEditing] = useState(false);
  const [removed, setRemoved] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [start, setStart] = useState<Day>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const { steps, cautions, basicReason } = useMemo(() => recommend(answers, { preview: __DEV__ && preview }), [answers, preview]);

  const selected = steps.filter(step => !removed.includes(step.id)).map(step => ({
    ...step,
    details: { ...step.details, note: notes[step.id]?.trim() || step.details.note },
  }));
  const hasUnreviewed = selected.some(step => step.unreviewed);
  const format = (day: Day) => formatDay(day, { weekday: "short", month: "short", day: "numeric" });

  async function saveImport(confirmedSignature?: string) {
    if (!start || saving) return;
    setSaving(true);
    setError("");
    let added = 0;
    try {
      await save(state => { added = importRecommendation(state, start, selected,
        confirmedSignature !== undefined ? { confirmedSignature } : undefined); });
      setStart(undefined);
      setMessage(added ? `Added ${added} ${added === 1 ? "step" : "steps"} starting ${format(start)}.` : "Those steps are already on your calendar.");
    } catch (cause) {
      setError(cause instanceof RoutineImportError ? cause.message : "The routine couldn’t be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function confirmReplacement() {
    if (!start) return;
    const signature = importSignature(getSnapshot(), start, selected);
    Alert.alert("Replace routine steps?", `This replaces AM or PM routines represented in this plan from ${format(start)} onward. Checkoffs for displaced steps from that date will be cleared.`, [
      { text: "Keep existing", style: "cancel" },
      { text: "Replace routines", style: "destructive", onPress: () => void saveImport(signature) },
    ]);
  }

  return <>
    <Copy kind="title" accessibilityRole="header">Your routine plan</Copy>
    {!!basicReason && <Copy kind="muted">{basicReason}</Copy>}
    {__DEV__ && <>
      <Button label={preview ? "Hide unreviewed preview" : "Show unreviewed development preview"} tone="quiet" onPress={() => {
        setPreview(value => !value); setNotes({}); setRemoved([]); setMessage("");
      }} />
      {preview && <Copy kind="error" accessibilityRole="alert">Development preview. Unreviewed ingredient steps are for testing only.</Copy>}
    </>}
    <Button label={editing ? "Done editing" : "Edit plan"} tone="secondary" icon="edit-2" onPress={() => setEditing(!editing)} />
    {periods.map(period => <Card key={period}>
      <Copy kind="heading" accessibilityRole="header">{period === "AM" ? "Morning (AM)" : "Evening (PM)"}</Copy>
      {steps.filter(step => step.period === period && (editing || !removed.includes(step.id))).map(step => {
        const included = !removed.includes(step.id);
        return <View key={step.id} style={{ gap: 6 }}>
          <Copy kind="label">{step.details.name}</Copy>
          {!!step.details.brand && <Copy kind="muted">Our product · {step.details.brand}</Copy>}
          <Copy kind="muted">{step.ingredientId ? (step.details.type === "essence" ? "Essence · " : "Serum · ") : ""}{schedule(step, today)} · {step.why}</Copy>
          {step.unreviewed && <Copy kind="error">Unreviewed ingredient</Copy>}
          {editing && <>
            <View style={styles.wrap}><Choice label={included ? `Included · ${step.details.name}` : `Add back · ${step.details.name}`}
              selected={included} onPress={() => setRemoved(values => included ? [...values, step.id] : values.filter(id => id !== step.id))} /></View>
            {included && <Field label={`Calendar note for ${step.details.name}`} value={notes[step.id] ?? ""}
              maxLength={300} onChangeText={value => setNotes(values => ({ ...values, [step.id]: value }))} />}
          </>}
        </View>;
      })}
      {!editing && !selected.some(step => step.period === period) && <Copy kind="muted">No steps selected.</Copy>}
    </Card>)}
    <Card>
      <Copy kind="heading" accessibilityRole="header">Before you start</Copy>
      {cautions.map(caution => <Copy key={caution} kind="muted">{caution}</Copy>)}
    </Card>
    {hasUnreviewed && <Copy kind="muted">Remove the unreviewed step or hide the preview to add this plan to your calendar.</Copy>}
    {!!message && <Copy accessibilityLiveRegion="polite">{message}</Copy>}
    <Button label="Add to weekly calendar" icon="calendar" disabled={!selected.length || hasUnreviewed}
      onPress={() => { setError(""); setMessage(""); setStart(today); }} />
    <View style={styles.wrap}>
      <Button label="Retake survey" tone="secondary" onPress={retake} />
      <Button label="Delete survey answers" tone="quiet" onPress={onDelete} />
    </View>
    {start && <Sheet title="Add to weekly calendar" onClose={() => { if (!saving) setStart(undefined); }}>
      <Copy kind="label">Start date</Copy>
      <View style={styles.wrap}>{Array.from({ length: 7 }, (_, index) => addDays(today, index)).map(day =>
        <Choice key={day} label={format(day)} selected={start === day} onPress={() => { if (!saving) setStart(day); }} />)}</View>
      <Copy kind="muted">Add missing steps to keep your existing routines, or confirm a replacement from the start date.</Copy>
      {!!error && <Copy kind="error" accessibilityRole="alert">{error}</Copy>}
      <Button label="Add missing steps" disabled={saving} onPress={() => void saveImport()} />
      <Button label="Review replacement" tone="quiet" disabled={saving} onPress={confirmReplacement} />
    </Sheet>}
  </>;
}
