import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { RecommendationResults } from "../src/components/RecommendationResults";
import { canAdvance, canSkip, questions, skippedAnswer, SurveyProgress, SurveyQuestion } from "../src/components/SurveyQuestions";
import { Button, Card, Copy, Screen, styles } from "../src/components/ui";
import { usePlanner } from "../src/data/context";
import { emptySurvey, type SurveyAnswers } from "../src/domain/skinSurvey";

export default function SkinSurveyScreen() {
  const router = useRouter();
  const { data, save } = usePlanner();
  const [mode, setMode] = useState<"overview" | "consent" | "questions" | "results">(() => data.skinSurvey ? "results" : "overview");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState(emptySurvey);
  const [consentedAt, setConsentedAt] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [title, hint] = questions[index];

  function begin() {
    setAnswers(emptySurvey());
    setConsentedAt(undefined);
    setIndex(0);
    setError("");
    setMode("consent");
  }

  async function advance(skip = false) {
    if (!consentedAt || busy) return;
    const draft: SurveyAnswers = skip ? { ...answers, ...skippedAnswer(index) } : answers;
    setAnswers(draft);
    if (index < questions.length - 1) { setIndex(index + 1); return; }
    setBusy(true);
    setError("");
    try {
      await save(state => {
        state.skinSurvey = { consentVersion: 1, consentedAt, answers: draft };
      });
      setAnswers(emptySurvey());
      setMode("results");
    } catch {
      setError("Your answers couldn’t be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function deleteAnswers() {
    Alert.alert("Delete survey answers?", "This removes your answers and survey consent from this device. Steps already added to your calendar stay there.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete answers", style: "destructive", onPress: () => {
        setError("");
        setBusy(true);
        void save(state => { state.skinSurvey = null; }).then(() => {
          setAnswers(emptySurvey()); setConsentedAt(undefined); setMode("overview");
        }).catch(() => setError("Your answers couldn’t be deleted. Try again.")).finally(() => setBusy(false));
      } },
    ]);
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return <Screen key={mode === "questions" ? index : mode} includeBottom>
    <View style={{ alignSelf: "flex-start" }}><Button label="Back" tone="quiet" icon="arrow-left" disabled={busy} onPress={() => {
      setError("");
      if (mode === "questions") {
        if (index > 0) setIndex(index - 1);
        else setMode("consent");
      } else if (mode === "consent") {
        setAnswers(emptySurvey()); setConsentedAt(undefined);
        setMode(data.skinSurvey ? "results" : "overview");
      } else leave();
    }} /></View>
    {mode === "overview" && <>
      <Copy kind="title" accessibilityRole="header">Skin survey</Copy>
      <Copy>Answer {questions.length} questions for a morning and evening routine you can edit and add to your calendar.</Copy>
      <Button label="Start survey" onPress={begin} />
    </>}
    {mode === "consent" && <>
      <Copy kind="title" accessibilityRole="header">Your answers stay here</Copy>
      <Card>
        <Copy>The survey asks about your skin, preferences, and health-related factors used to keep the routine suggestions conservative.</Copy>
        <Copy kind="muted">Answers and consent are saved on this device only when you finish. You can retake the survey or delete your answers at any time.</Copy>
      </Card>
      <Button label="I agree and want to continue" onPress={() => { setConsentedAt(new Date().toISOString()); setMode("questions"); }} />
      <Button label="Not now" tone="quiet" onPress={() => {
        setAnswers(emptySurvey()); setConsentedAt(undefined);
        setMode(data.skinSurvey ? "results" : "overview");
      }} />
    </>}
    {mode === "questions" && <View style={{ gap: 18 }}>
      <SurveyProgress index={index} />
      <Copy kind="title" accessibilityRole="header">{title}</Copy>
      {!!hint && <Copy kind="muted">{hint}</Copy>}
      <SurveyQuestion index={index} answers={answers} update={patch => setAnswers(value => ({ ...value, ...patch }))} />
      <View style={styles.wrap}>
        <Button label={index === questions.length - 1 ? "See my routine" : "Continue"} disabled={busy || !canAdvance(index, answers)}
          onPress={() => void advance()} />
        {canSkip(index) && <Button label="Skip this question" tone="quiet" disabled={busy} onPress={() => void advance(true)} />}
      </View>
    </View>}
    {mode === "results" && data.skinSurvey && <RecommendationResults answers={data.skinSurvey.answers} retake={begin} onDelete={() => {
      if (!busy) deleteAnswers();
    }} />}
    {!!error && <Copy kind="error" accessibilityRole="alert">{error}</Copy>}
  </Screen>;
}
