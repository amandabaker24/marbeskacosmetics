import { View } from "react-native";
import { stepTypes, type StepType } from "../domain/routines";
import { Choice, Copy, styles } from "./ui";

export function StepTypes({ selected, onSelect }: { selected: StepType; onSelect: (type: StepType) => void }) {
  return <View style={{ gap: 8 }}>
    <Copy kind="label">Step type</Copy>
    <View style={styles.wrap}>{stepTypes.map(type => <Choice key={type} label={type[0].toUpperCase() + type.slice(1)}
      selected={selected === type} onPress={() => onSelect(type)} />)}</View>
  </View>;
}
