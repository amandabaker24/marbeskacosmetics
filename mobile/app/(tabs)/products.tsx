import { useState } from "react";
import { Alert, View } from "react-native";
import { StepTypes } from "../../src/components/StepTypes";
import { Button, Card, Copy, Field, Icon, IconButton, Screen, Sheet, styles, useTheme } from "../../src/components/ui";
import { usePlanner } from "../../src/data/context";
import { removeProduct, storeProduct } from "../../src/domain/products";
import type { Product } from "../../src/domain/routines";

export default function ProductsScreen() {
  const { data, save } = usePlanner();
  const theme = useTheme();
  const [editing, setEditing] = useState<Product | "new">();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(false);
  const products = [...data.products].sort((a, b) => a.name.localeCompare(b.name));

  function confirmDelete(product: Product) {
    Alert.alert("Remove product?", `Remove ${product.name} from your shelf? Your saved routine steps will still use their product details.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => {
        setError(false);
        setDeleting(true);
        void save(state => removeProduct(state, product.id)).then(() => setEditing(undefined))
          .catch(() => setError(true)).finally(() => setDeleting(false));
      } },
    ]);
  }

  return <Screen>
    <Copy kind="title" accessibilityRole="header">Products</Copy>
    <Copy kind="muted">Keep your products here to add them to a routine.</Copy>
    <Button label="Add product" icon="plus" onPress={() => { setError(false); setEditing("new"); }} />
    {!products.length && <Card>
      <Icon name="archive" color={theme.accent} />
      <Copy kind="heading">Your shelf is empty</Copy>
      <Copy kind="muted">Add a product you’d like to use in your routine.</Copy>
    </Card>}
    {products.map(product => <Card key={product.id} style={{ flexDirection: "row", alignItems: "center" }}>
      <View style={{ width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: theme.soft }}>
        <Icon name={product.type === "sunscreen" ? "sun" : product.type === "other" ? "archive" : "droplet"} color={theme.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Copy kind="label">{product.name}</Copy>
        <Copy kind="muted">{[product.brand, product.type].filter(Boolean).join(" · ")}</Copy>
      </View>
      <IconButton label={`Edit ${product.name}`} name="edit-2" onPress={() => { setError(false); setEditing(product); }} />
    </Card>)}
    {editing && <ProductEditor product={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)}
      onSave={details => save(state => { storeProduct(state, details, editing === "new" ? undefined : editing.id); })}
      onDelete={editing === "new" ? undefined : () => confirmDelete(editing)} deleting={deleting} deleteError={error} />}
  </Screen>;
}

function ProductEditor({ product, onClose, onSave, onDelete, deleting, deleteError }: {
  product?: Product;
  onClose: () => void;
  onSave: (details: Omit<Product, "id">) => Promise<void>;
  onDelete?: () => void;
  deleting: boolean;
  deleteError: boolean;
}) {
  const [details, setDetails] = useState<Omit<Product, "id">>(product ?? { type: "other", name: "", brand: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const name = details.name.trim();
    if (!name) { setError("Enter a product name."); return; }
    setError("");
    setBusy(true);
    try { await onSave({ ...details, name, brand: details.brand.trim() }); onClose(); }
    catch { setError("The product couldn’t be saved. Try again."); setBusy(false); }
  }

  return <Sheet title={product ? "Edit product" : "Add a product"} onClose={onClose}>
    <Field label="Product name" value={details.name} maxLength={100} onChangeText={name => setDetails(value => ({ ...value, name }))} />
    <Field label="Brand (optional)" value={details.brand} maxLength={80} onChangeText={brand => setDetails(value => ({ ...value, brand }))} />
    <StepTypes selected={details.type} onSelect={type => setDetails(value => ({ ...value, type }))} />
    {!!error && <Copy kind="error" accessibilityRole="alert">{error}</Copy>}
    {deleteError && <Copy kind="error" accessibilityRole="alert">The product couldn’t be removed. Try again.</Copy>}
    <View style={styles.wrap}>
      <Button label="Save product" disabled={busy || deleting} onPress={() => void submit()} />
      {onDelete && <Button label="Remove product" tone="quiet" disabled={busy || deleting} onPress={onDelete} />}
    </View>
  </Sheet>;
}
