import { Tabs } from "expo-router";
import { Icon, useTheme } from "../../src/components/ui";

export default function TabsLayout() {
  const theme = useTheme();
  return <Tabs screenOptions={{
    headerShown: false,
    tabBarActiveTintColor: theme.accent,
    tabBarInactiveTintColor: theme.muted,
    tabBarStyle: { backgroundColor: theme.chrome, borderTopColor: theme.line },
    tabBarItemStyle: { minHeight: 48 },
    sceneStyle: { backgroundColor: theme.bg },
  }}>
    <Tabs.Screen name="index" options={{ title: "Routine", tabBarIcon: ({ color }) => <Icon name="calendar" color={color} /> }} />
    <Tabs.Screen name="products" options={{ title: "Products", tabBarIcon: ({ color }) => <Icon name="archive" color={color} /> }} />
    <Tabs.Screen name="progress" options={{ title: "Progress", tabBarIcon: ({ color }) => <Icon name="bar-chart-2" color={color} /> }} />
    <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: ({ color }) => <Icon name="settings" color={color} /> }} />
  </Tabs>;
}
