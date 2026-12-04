import { useState } from "react";
import { View } from "react-native";
import { StepEditor } from "../src/components/StepEditor";
import { Button, Card, Copy, Icon, Screen, styles, useTheme, type IconName } from "../src/components/ui";
import { useToday } from "../src/components/useToday";
import { usePlanner } from "../src/data/context";
import { addStep, type Period, type PlannerData } from "../src/domain/routines";
import { addStarter } from "../src/domain/starter";

const slides: { title: string; description: string; icon: IconName }[] = [
  { title: "Make time for your routine", description: "Plan morning and evening skincare, one day at a time.", icon: "sun" },
  { title: "A week that fits you", description: "Choose the days each step repeats and check it off along the way.", icon: "calendar" },
  { title: "Start your first routine", description: "Try the daily starter template or build a routine of your own.", icon: "check-square" },
];

export default function Onboarding() {
  const { data, save } = usePlanner();
  const theme = useTheme();
  const today = useToday();
  const [index, setIndex] = useState(0);
  const [creating, setCreating] = useState(false);
  const [editor, setEditor] = useState<{ period: Period; day: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const slide = slides[index];
  const last = index === slides.length - 1;

  function finish(create?: (state: PlannerData) => void) {
    return save(state => {
      if (state.preferences.onboarded) return;
      create?.(state);
      state.preferences.onboarded = true;
    });
  }

  async function proceed(template = false) {
    if (busy) return;
    setError("");
    setBusy(true);
    try { await finish(template ? state => addStarter(state, today) : undefined); }
    catch { setError("The planner couldn’t be set up. Try again."); setBusy(false); }
  }

  return <Screen>
    <Copy kind="wordmark" style={{ color: theme.accent, marginTop: 10 }}>MARBESKA</Copy>
    <View style={{ gap: 16, marginTop: 22 }}>
      <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}>
        <Icon name={slide.icon} size={31} color={theme.accent} />
      </View>
      <View accessible accessibilityLabel={`Introduction, page ${index + 1} of ${slides.length}`} style={{ flexDirection: "row", gap: 7 }}>
        {slides.map((item, position) => <View key={item.title} style={{ height: 5, width: position === index ? 21 : 7, borderRadius: 4,
          backgroundColor: position === index ? theme.accent : theme.line }} />)}
      </View>
      <Copy kind="title" accessibilityRole="header">{slide.title}</Copy>
      <Copy kind="muted">{slide.description}</Copy>
    </View>
    {last && <Card>
      <View style={{ gap: 3 }}>
        <Copy kind="label">Morning</Copy>
        <Copy kind="muted">Cleanser, essence, moisturizer, sunscreen</Copy>
      </View>
      <View style={{ gap: 3 }}>
        <Copy kind="label">Evening</Copy>
        <Copy kind="muted">Cleanser, essence, moisturizer</Copy>
      </View>
    </Card>}
    {creating ? <Card>
      <Copy kind="heading">When is your first step?</Copy>
      <View style={styles.wrap}>
        <Button label="Morning" icon="sun" tone="secondary" onPress={() => setEditor({ period: "AM", day: today })} />
        <Button label="Evening" icon="moon" tone="secondary" onPress={() => setEditor({ period: "PM", day: today })} />
        <Button label="Cancel" tone="quiet" onPress={() => setCreating(false)} />
      </View>
    </Card> : last ? <>
      <Button label="Use starter routine" disabled={busy} onPress={() => void proceed(true)} />
      <Button label="Create my own" tone="secondary" disabled={busy} onPress={() => setCreating(true)} />
    </> : <Button label="Continue" onPress={() => setIndex(index + 1)} />}
    {!!error && <Copy kind="error" accessibilityRole="alert">{error}</Copy>}
    <View style={styles.row}>
      {index > 0 ? <Button label="Back" tone="quiet" disabled={busy} onPress={() => { setCreating(false); setIndex(index - 1); }} /> : <View />}
      <Button label="Skip for now" tone="quiet" disabled={busy} onPress={() => void proceed()} />
    </View>
    {editor && <StepEditor products={data.products} day={editor.day} onClose={() => setEditor(undefined)}
      onSave={(details, rule) => finish(state => { if (details) addStep(state, editor.day, editor.period, details, rule); })} />}
  </Screen>;
}
