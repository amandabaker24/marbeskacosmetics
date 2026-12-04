import Feather from "@expo/vector-icons/Feather";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  useColorScheme, type TextInputProps, type TextProps, type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Keep the website’s deep burgundy background in both appearance modes.
const burgundy = {
  bg: "#320B19", surface: "#591E33", chrome: "#320B19", soft: "#692940", scrim: "#20061099",
  ink: "#F5E8D2", muted: "#E6C7BC", line: "#825263", controlLine: "#AD788A",
  accent: "#EFAB80", primary: "#D88C5B", onAccent: "#320B19", error: "#FFB8C4",
  green: "#B8D5BA", greenSoft: "#303C35",
};
const dark: typeof burgundy = {
  ...burgundy,
  surface: "#3F0F20", chrome: "#200610", soft: "#4A1426",
};

export function useTheme() {
  return useColorScheme() === "dark" ? dark : burgundy;
}

const serif = Platform.select({ ios: "Georgia", android: "serif" });

export function Copy({ kind = "body", style, ...props }: TextProps & { kind?: "body" | "muted" | "label" | "title" | "heading" | "wordmark" | "error" }) {
  const theme = useTheme();
  const color = kind === "muted" ? theme.muted : kind === "error" ? theme.error : theme.ink;
  return <Text {...props} style={[{ color }, textStyles[kind], style]} />;
}

const textStyles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 23 },
  muted: { fontSize: 14, lineHeight: 21 },
  label: { fontSize: 14, fontWeight: "600" },
  title: { fontFamily: serif, fontSize: 38, fontWeight: "400" },
  heading: { fontFamily: serif, fontSize: 25, fontWeight: "400" },
  wordmark: { fontFamily: serif, fontSize: 19, letterSpacing: 3, fontWeight: "500" },
  error: { fontSize: 14, lineHeight: 20 },
});

export type IconName = keyof typeof Feather.glyphMap;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const theme = useTheme();
  return <Feather name={name} size={size} color={color ?? theme.ink} accessible={false} />;
}

export function IconButton({ name, label, onPress, disabled }: { name: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, { backgroundColor: pressed ? theme.soft : "transparent", opacity: disabled ? 0.35 : 1 }]}>
    <Icon name={name} />
  </Pressable>;
}

export function Button({ label, onPress, tone = "primary", disabled, icon }: {
  label: string; onPress: () => void; tone?: "primary" | "secondary" | "quiet"; disabled?: boolean; icon?: IconName;
}) {
  const theme = useTheme();
  const color = tone === "primary" ? theme.onAccent : theme.accent;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, {
      backgroundColor: tone === "primary" ? (pressed ? theme.accent : theme.primary) : tone === "secondary" ? theme.soft : "transparent",
      opacity: disabled ? 0.45 : pressed && tone !== "primary" ? 0.78 : 1,
    }]}>
    {icon && <Icon name={icon} size={17} color={color} />}
    <Copy kind="label" style={{ color, textAlign: "center" }}>{label}</Copy>
  </Pressable>;
}

export function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={[styles.choice, { borderColor: selected ? theme.accent : theme.controlLine, backgroundColor: selected ? theme.soft : theme.surface }]}>
    <Copy kind="label" style={{ color: selected ? theme.accent : theme.ink }}>{label}</Copy>
  </Pressable>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }, style]}>{children}</View>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const theme = useTheme();
  return <View style={{ gap: 6 }}>
    <Copy kind="label">{label}</Copy>
    <TextInput keyboardAppearance="dark" {...props} accessibilityLabel={label} placeholderTextColor={theme.muted}
      style={[styles.field, { color: theme.ink, backgroundColor: theme.surface, borderColor: theme.controlLine }, props.style]} />
  </View>;
}

export function Screen({ children, includeBottom = false }: { children: ReactNode; includeBottom?: boolean }) {
  const theme = useTheme();
  return <SafeAreaView edges={includeBottom ? ["top", "left", "right", "bottom"] : ["top", "left", "right"]}
    style={{ flex: 1, backgroundColor: theme.bg }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.screen}>{children}</ScrollView>
  </SafeAreaView>;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const theme = useTheme();
  return <Modal visible animationType="slide" transparent onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.backdrop, { backgroundColor: theme.scrim }]}>
      <SafeAreaView edges={["bottom", "left", "right"]} style={[styles.sheet, { backgroundColor: theme.bg }]} accessibilityViewIsModal>
        <View style={styles.row}>
          <Copy kind="heading" accessibilityRole="header" style={{ flex: 1 }}>{title}</Copy>
          <IconButton label="Close" name="x" onPress={onClose} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingBottom: 12 }}>{children}</ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}

export const styles = StyleSheet.create({
  screen: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 22, paddingTop: 14, paddingBottom: 28, gap: 18 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  button: { minHeight: 48, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  iconButton: { width: 44, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  choice: { minHeight: 46, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: 20, justifyContent: "center" },
  field: { minHeight: 50, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: 12, fontSize: 16 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  backdrop: { flex: 1, justifyContent: "flex-end", paddingTop: 52 },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 22, paddingTop: 12, maxHeight: "100%", gap: 10, width: "100%", maxWidth: 680, alignSelf: "center" },
});
