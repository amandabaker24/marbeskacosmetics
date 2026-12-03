import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { Button, Copy, useTheme } from "../src/components/ui";
import { PlannerProvider, usePlanner } from "../src/data/context";
import { ReminderSync } from "../src/notifications/ReminderSync";

export default function RootLayout() {
  const theme = useTheme();
  return <>
    <StatusBar style="light" />
    <PlannerProvider loading={(error, retry) => (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: "center", alignItems: "center", padding: 24, gap: 18 }}>
        <Copy kind="wordmark">MARBESKA</Copy>
        {error ? <>
          <Copy kind="error" accessibilityRole="alert">Your planner couldn’t open.</Copy>
          <Button label="Try again" onPress={retry} />
        </> : <ActivityIndicator accessibilityLabel="Opening your planner" color={theme.accent} />}
      </View>
    )}>
      <ReminderSync />
      <PlannerRoutes />
    </PlannerProvider>
  </>;
}

function PlannerRoutes() {
  const { data } = usePlanner();
  const theme = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
    <Stack.Protected guard={data.preferences.onboarded}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="skin-survey" />
      <Stack.Screen name="open-source-licenses" />
    </Stack.Protected>
    <Stack.Protected guard={!data.preferences.onboarded}>
      <Stack.Screen name="onboarding" />
    </Stack.Protected>
  </Stack>;
}
