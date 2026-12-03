import { useState } from "react";
import { View } from "react-native";
import { formatDay, weekOf, type Day } from "../domain/dates";
import { type Occurrence, type Product, type Rule, type Scope, type StepDetails } from "../domain/routines";
import { fromProduct } from "../domain/products";
import { StepTypes } from "./StepTypes";
import { Button, Choice, Copy, Field, Sheet, styles } from "./ui";

const scopes: { value: Scope; label: string }[] = [
  { value: "day", label: "This day only" },
  { value: "future", label: "This and future days" },
  { value: "all", label: "All days" },
];
const rules: { value: Rule["kind"]; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekdays", label: "Selected weekdays" },
  { value: "once", label: "One time" },
];

export function StepEditor({ day, occurrence, repeatEdit = false, products, onClose, onSave }: {
  day: Day; occurrence?: Occurrence; repeatEdit?: boolean; products: Product[]; onClose: () => void;
  onSave: (details: StepDetails | null, rule: Rule, scope: Scope) => Promise<void>;
}) {
  const [details, setDetails] = useState<StepDetails>(occurrence?.details ?? { type: "cleanser", name: "", brand: "", note: "" });
  const [rule, setRule] = useState<Rule>(occurrence?.segment.rule ?? { kind: "daily" });
  const [scope, setScope] = useState<Scope | null>(repeatEdit ? null : "all");
  const [shelf, setShelf] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const showRule = !deleting && (!repeatEdit || (scope !== null && scope !== "day"));

  async function submit() {
    if (!scope || busy) return;
    const cleaned = { ...details, name: details.name.trim(), brand: details.brand.trim(), note: details.note.trim() };
    if (!deleting && (!cleaned.name || (showRule && rule.kind === "weekdays" && !rule.days.length))) {
      setError(cleaned.name ? "Choose at least one weekday." : "Enter a product name.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await onSave(deleting ? null : cleaned, rule, scope);
      onClose();
    } catch {
      setError("Your change couldn’t be saved. Try again.");
      setBusy(false);
    }
  }

  return <Sheet title={deleting ? "Delete step" : occurrence ? "Edit step" : "Add a step"} onClose={onClose}>
    {!deleting && <>
      {!!products.length && <>
        <Button label={shelf ? "Hide product shelf" : "Choose from product shelf"} tone="secondary" icon="archive" onPress={() => setShelf(!shelf)} />
        {shelf && <View style={styles.wrap}>{[...products].sort((a, b) => a.name.localeCompare(b.name)).map(product =>
          <Choice key={product.id} label={[product.name, product.brand].filter(Boolean).join(" · ")} selected={false}
            onPress={() => { setDetails(value => fromProduct(product, value.note)); setShelf(false); }} />)}</View>}
      </>}
      <StepTypes selected={details.type} onSelect={type => setDetails(value => ({ ...value, type }))} />
      <Field label="Product name" value={details.name} maxLength={100} onChangeText={name => setDetails(value => ({ ...value, name }))} />
      <Field label="Brand (optional)" value={details.brand} maxLength={80} onChangeText={brand => setDetails(value => ({ ...value, brand }))} />
      <Field label="Note (optional)" value={details.note} maxLength={300} multiline onChangeText={note => setDetails(value => ({ ...value, note }))} />
    </>}
    {repeatEdit && <View style={{ gap: 8 }}>
      <Copy kind="label">Apply to</Copy>
      <View style={styles.wrap}>{scopes.map(item => <Choice key={item.value} label={item.label} selected={scope === item.value} onPress={() => setScope(item.value)} />)}</View>
    </View>}
    {showRule && <View style={{ gap: 8 }}>
      <Copy kind="label">Repeat</Copy>
      <View style={styles.wrap}>{rules.map(item => <Choice key={item.value} label={item.label} selected={rule.kind === item.value}
        onPress={() => setRule(item.value === "weekdays" ? { kind: "weekdays", days: [] } : { kind: item.value })} />)}</View>
      {rule.kind === "weekdays" && <View style={styles.wrap}>{weekOf(day).map((date, index) => <Choice key={date}
        label={formatDay(date, { weekday: "short" })} selected={rule.days.includes(index)}
        onPress={() => setRule({ kind: "weekdays", days: rule.days.includes(index) ? rule.days.filter(value => value !== index) : [...rule.days, index] })} />)}</View>}
    </View>}
    {!!error && <Copy kind="error" accessibilityRole="alert">{error}</Copy>}
    <Button label={deleting ? "Confirm deletion" : "Save step"} disabled={busy || !scope} onPress={() => void submit()} />
    {occurrence && <Button label={deleting ? "Keep step" : "Delete step"} tone="quiet" disabled={busy} onPress={() => {
      setDeleting(!deleting);
      setError("");
      if (repeatEdit) setScope(null);
    }} />}
  </Sheet>;
}
