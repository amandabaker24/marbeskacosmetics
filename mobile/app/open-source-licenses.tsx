import { useRouter } from "expo-router";
import { View } from "react-native";
import source from "../data/source.json";
import { Button, Card, Copy, Screen } from "../src/components/ui";

export default function OpenSourceLicenses() {
  const router = useRouter();
  return <Screen includeBottom>
    <View style={{ alignSelf: "flex-start" }}><Button label="Back" icon="arrow-left" tone="quiet" onPress={() => {
      if (router.canGoBack()) router.back();
      else router.replace("/settings");
    }} /></View>
    <Copy kind="title" accessibilityRole="header">Open source licenses</Copy>
    <Card>
      <Copy kind="heading" accessibilityRole="header">Skincare Ingredients Dataset</Copy>
      <Copy kind="muted">Revision {source.commit.slice(0, 12)}</Copy>
      <Copy selectable>{source.licenseNotice}</Copy>
    </Card>
  </Screen>;
}
