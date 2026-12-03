import { View } from "react-native";
import { concernLabels, toggleExclusive, type Concern, type SurveyAnswers } from "../domain/skinSurvey";
import { Choice, Copy, Field, styles, useTheme } from "./ui";

const age = [["under18", "Under 18"], ["18-24", "18–24"], ["25-34", "25–34"], ["35-44", "35–44"], ["45-54", "45–54"], ["55-plus", "55+"]] as const;
const skin = [["dry", "Tight or dry"], ["oily", "Oily all over"], ["combination", "Oily in T-zone only"], ["normal", "Comfortable"], ["unsure", "Not sure"]] as const;
const sensitivity = [["low", "Rarely"], ["medium", "Sometimes"], ["high", "Often"]] as const;
const pregnancy = [["yes", "Yes"], ["no", "No"], ["private", "Prefer not to say"]] as const;
const allergies = [["none", "None"], ["fragrance", "Fragrance"], ["salicylates", "Aspirin or salicylates"], ["other", "Other (type it)"]] as const;
const products = [["cleanser", "Cleanser"], ["essence", "Essence"], ["serum", "Serum"], ["moisturizer", "Moisturizer"], ["sunscreen", "Sunscreen"], ["nothing", "Nothing"]] as const;
const actives = [["retinoid", "Retinoid"], ["aha-bha", "AHA/BHA"], ["benzoyl-peroxide", "Benzoyl peroxide"], ["vitamin-c", "Vitamin C"], ["prescription", "Prescription skin medicine"], ["none", "None"], ["unsure", "Not sure"]] as const;
const medical = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]] as const;
const sunscreen = [["daily", "Daily"], ["sometimes", "Sometimes"], ["rarely", "Rarely"]] as const;
const length = [["2-3", "2–3"], ["4-5", "4–5"], ["6-plus", "6+"]] as const;
const texture = [["watery", "Watery"], ["milky", "Milky essence"], ["gel", "Gel"], ["rich", "Rich cream"], ["no-preference", "No preference"]] as const;
const budget = [["under25", "Under $25"], ["25-34", "$25–34"], ["35-44", "$35–44"], ["45-plus", "$45+"]] as const;

export const questions = [
  ["What's your age range?", "For anyone under 18, the plan stays with cleanser, moisturizer, and sunscreen."],
  ["How does your skin feel a few hours after washing?", ""],
  ["How often do products sting, burn or turn your skin red?", ""],
  ["What are your top 3 concerns, in order?", "Select up to three. Tap a concern again to remove it."],
  ["Are you pregnant, trying to become pregnant or breastfeeding?", ""],
  ["Any allergies or ingredients you avoid?", "Select all that apply."],
  ["What do you use now?", "Select all that apply."],
  ["Do you use any of these?", "Select all that apply."],
  ["Do you have painful acne, a rash, broken skin, a changing spot, or ongoing care for a skin condition?", ""],
  ["How often do you wear sunscreen?", ""],
  ["How many steps do you want?", "Choose the number of steps you’d like in each routine."],
  ["What textures do you like?", "Select all that apply. For example, you might like a watery toner and a rich cream moisturizer."],
  ["What do you usually spend per product?", "Prices are in USD."],
] as const;

const skips: Partial<Record<number, Partial<SurveyAnswers>>> = {
  1: { skinType: undefined },
  2: { sensitivity: undefined },
  3: { concerns: [] },
  4: { pregnancy: undefined },
  6: { products: undefined },
  9: { sunscreenUse: undefined },
  10: { length: undefined },
  11: { textures: undefined, texture: undefined },
  12: { budget: undefined },
};

export function canSkip(index: number) { return index in skips; }
export function skippedAnswer(index: number) { return skips[index] ?? {}; }

export function canAdvance(index: number, answers: SurveyAnswers) {
  switch (index) {
    case 0: return !!answers.age;
    case 1: return !!answers.skinType;
    case 2: return !!answers.sensitivity;
    case 3: return answers.concerns.length > 0;
    case 4: return !!answers.pregnancy;
    case 5: return !!answers.allergies?.length && (!answers.allergies.includes("other") || !!answers.avoid.trim());
    case 6: return !!answers.products?.length;
    case 7: return !!answers.currentActives?.length;
    case 8: return !!answers.medical;
    case 9: return !!answers.sunscreenUse;
    case 10: return !!answers.length;
    case 11: return !!answers.textures?.length;
    case 12: return !!answers.budget;
    default: return false;
  }
}

function Options<T extends string>({ items, selected, select }: {
  items: readonly (readonly [T, string])[]; selected: readonly string[]; select: (item: T) => void;
}) {
  return <View style={styles.wrap}>{items.map(([id, label]) =>
    <Choice key={id} label={label} selected={selected.includes(id)} onPress={() => select(id)} />)}</View>;
}

function single<T>(value: T | undefined): T[] {
  return value === undefined ? [] : [value];
}

export function SurveyProgress({ index }: { index: number }) {
  const theme = useTheme();
  const done = index + 1;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Survey progress"
    accessibilityValue={{ min: 0, max: questions.length, now: done, text: `Question ${done} of ${questions.length}` }} style={{ gap: 8 }}>
    <Copy kind="label">Question {done} of {questions.length}</Copy>
    <View style={{ height: 5, borderRadius: 4, backgroundColor: theme.line }}>
      <View style={{ width: `${100 * done / questions.length}%`, height: 5, borderRadius: 4, backgroundColor: theme.accent }} />
    </View>
  </View>;
}

export function SurveyQuestion({ index, answers, update }: {
  index: number; answers: SurveyAnswers; update: (patch: Partial<SurveyAnswers>) => void;
}) {
  switch (index) {
    case 0: return <Options items={age} selected={single(answers.age)} select={age => update({ age })} />;
    case 1: return <Options items={skin} selected={single(answers.skinType)} select={skinType => update({ skinType })} />;
    case 2: return <Options items={sensitivity} selected={single(answers.sensitivity)} select={sensitivity => update({ sensitivity })} />;
    case 3: return <View style={styles.wrap}>{(Object.entries(concernLabels) as [Concern, string][]).map(([id, label]) => {
      const rank = answers.concerns.indexOf(id);
      return <Choice key={id} label={rank >= 0 ? `${rank + 1}. ${label}` : label} selected={rank >= 0} onPress={() => {
        if (rank >= 0) update({ concerns: answers.concerns.filter(concern => concern !== id) });
        else if (answers.concerns.length < 3) update({ concerns: [...answers.concerns, id] });
      }} />;
    })}</View>;
    case 4: return <Options items={pregnancy} selected={single(answers.pregnancy)} select={pregnancy => update({ pregnancy })} />;
    case 5: return <>
      <Options items={allergies} selected={answers.allergies ?? []} select={item => {
        const allergies = toggleExclusive(answers.allergies ?? [], item, ["none"]);
        update({ allergies, avoid: allergies.includes("other") ? answers.avoid : "" });
      }} />
      {answers.allergies?.includes("other") && <Field label="Other ingredients to avoid" value={answers.avoid} maxLength={300}
        onChangeText={avoid => update({ avoid })} autoCorrect={false} multiline />}
    </>;
    case 6: return <Options items={products} selected={answers.products ?? []}
      select={item => update({ products: toggleExclusive(answers.products ?? [], item, ["nothing"]) })} />;
    case 7: return <Options items={actives} selected={answers.currentActives ?? []}
      select={item => update({ currentActives: toggleExclusive(answers.currentActives ?? [], item, ["none", "unsure"]) })} />;
    case 8: return <Options items={medical} selected={single(answers.medical)} select={medical => update({ medical })} />;
    case 9: return <Options items={sunscreen} selected={single(answers.sunscreenUse)} select={sunscreenUse => update({ sunscreenUse })} />;
    case 10: return <Options items={length} selected={single(answers.length)} select={length => update({ length })} />;
    case 11: return <Options items={texture} selected={answers.textures ?? []}
      select={item => update({ textures: toggleExclusive(answers.textures ?? [], item, ["no-preference"]) })} />;
    case 12: return <Options items={budget} selected={single(answers.budget)} select={budget => update({ budget })} />;
    default: return null;
  }
}
