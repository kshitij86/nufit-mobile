import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { colors } from "../theme/colors";
import ScreenScaffold from "../components/ScreenScaffold";
import PillButton, { TextButton } from "../components/PillButton";
import { BackButton, Body, Eyebrow, Heading } from "../components/Primitives";
import { FloorFigure, SiteFigure, TensionFigure, WeightFigure } from "../components/MeasureArt";
import { measurePrep, measureSites, weighIn } from "../data/measureSites";
import { useAppState } from "../state/AppState";
import { isWeightManagement, useQuestionnaire } from "../services/questionnaire";
import { RootNav } from "../navigation/types";
import { userMessage } from "../services/http";
import {
  saveMeasurement,
  siteErrorsOf,
  siteReading,
  siteValueError,
  SiteValues,
  useMeasurements,
  weightErrorOf,
  weightReading,
  weightValueError,
  type SiteReading,
} from "../services/measurements";
import { MeasureSiteId } from "../types";
import type { BodyModel } from "../assets/measureArt";
import { measurementInput } from "../utils/numericInput";

type Step = "model" | "prep" | "sites";
type Readings = [string, string, string];
const NO_READINGS: Readings = ["", "", ""];

const MODELS: { id: BodyModel; label: string; sub: string; tint: string; dot: string; ink: string }[] = [
  { id: "female", label: "Female", sub: "Hip-dominant landmarks", tint: "#FBEBE9", dot: "#EDA9A0", ink: "#A8564C" },
  { id: "male", label: "Male", sub: "Chest-dominant landmarks", tint: "#E6EEFC", dot: "#9CC0EE", ink: "#3A6AA8" },
];

const rise = FadeInDown.duration(300);

function Numbered({ n, size = 26, children }: { n: number; size?: number; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: size < 26 ? colors.rose : colors.blushTint,
          alignItems: "center",
          justifyContent: "center",
          marginTop: 1,
        }}
      >
        <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 12, color: colors.roseInk }}>{n}</Text>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function ModelStep({ model, onPick, optional }: { model: BodyModel; onPick: (m: BodyModel) => void; optional: boolean }) {
  return (
    <Animated.View entering={rise} style={{ gap: 10 }}>
      <Eyebrow>Last thing before measuring</Eyebrow>
      <Heading size={27}>Which body model should the guide use?</Heading>
      <Body size={14} style={{ marginBottom: 8 }}>
        This only changes the figure the measurement guide is drawn on. Your programme is written from your intake, not from this.
      </Body>
      {MODELS.map((m) => {
        const selected = model === m.id;
        return (
          <Pressable
            key={m.id}
            onPress={() => onPick(m.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              padding: 14,
              borderRadius: 24,
              backgroundColor: m.tint,
              borderWidth: 2,
              borderColor: selected ? m.dot : "transparent",
            }}
          >
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: m.dot, alignItems: "center", justifyContent: "center" }}>
              {selected && (
                <Animated.View entering={FadeIn.duration(200)}>
                  <Ionicons name="checkmark" size={22} color={colors.white} />
                </Animated.View>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: "Outfit_600SemiBold", fontSize: 19, color: m.ink }}>{m.label}</Text>
              <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 12, color: colors.secondary, marginTop: 2 }}>{m.sub}</Text>
            </View>
          </Pressable>
        );
      })}
      <View style={{ backgroundColor: colors.amberTint, borderRadius: 20, padding: 14, marginTop: 4 }}>
        <Body size={13} color={colors.amberInk}>
          Pregnant or postpartum? Use the female model — Dr. Kanika adds the trimester-specific sites at your first review.
        </Body>
      </View>
      {optional && (
        <View style={{ flexDirection: "row", gap: 10, backgroundColor: colors.blushTint, borderRadius: 20, padding: 14 }}>
          <Ionicons name="information-circle-outline" size={20} color={colors.roseText} />
          <Body size={13} color={colors.roseInk} style={{ flex: 1 }}>
            Measurements are only needed for weight-management programmes, so this is optional for you.
          </Body>
        </View>
      )}
    </Animated.View>
  );
}

function PrepStep() {
  return (
    <Animated.View entering={rise}>
      <Eyebrow>Before you measure</Eyebrow>
      <Heading size={26}>Two minutes of set-up makes every number count.</Heading>
      <Body size={13.5} style={{ marginTop: 8, marginBottom: 14 }}>
        Dr. Kanika compares these six numbers and your weight every fortnight, so measuring the same way each time matters more than anything else.
      </Body>
      <View style={{ backgroundColor: colors.blushTint, borderRadius: 22, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 6 }}>
        <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 12, color: colors.roseInk, paddingHorizontal: 12, marginBottom: 4 }}>
          How tight should the tape be?
        </Text>
        <TensionFigure />
        <Body size={12.5} color={colors.roseInk} style={{ paddingHorizontal: 12 }}>
          Flat on the skin all the way round, with no gap and no dent. You should be able to slide one finger under it.
        </Body>
      </View>
      <View style={{ marginTop: 10 }}>
        {measurePrep.map((p, i) => (
          <Animated.View
            key={p.title}
            entering={FadeInDown.duration(300).delay(120 + i * 60)}
            style={{ paddingVertical: 11, borderBottomWidth: i < measurePrep.length - 1 ? 1 : 0, borderColor: "#F7F0E8" }}
          >
            <Numbered n={i + 1}>
              <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 14, color: colors.ink }}>{p.title}</Text>
              <Body size={13} style={{ marginTop: 2 }}>
                {p.detail}
              </Body>
            </Numbered>
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}

function ReadingField({ label, unit, value, onChange, editable, warn }: {
  label: string;
  unit: Unit;
  value: string;
  onChange: (v: string) => void;
  editable: boolean;
  warn?: boolean;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 0.7, color: warn ? colors.coralInk : colors.muted }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 5 }}>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(measurementInput(t))}
          maxLength={6}
          editable={editable}
          keyboardType="decimal-pad"
          placeholder="0.0"
          placeholderTextColor={colors.faint}
          accessibilityLabel={`${label.toLowerCase()} in ${unit === "in" ? "inches" : "kilograms"}`}
          style={{ minWidth: 74, paddingVertical: 4, fontFamily: "Outfit_600SemiBold", fontSize: 24, color: colors.ink }}
        />
        <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 13, color: colors.secondary }}>{unit}</Text>
      </View>
    </View>
  );
}

type Unit = "in" | "kg";
type StopId = MeasureSiteId | "weight";

/** One stop of the guide: a site, or the weigh-in. */
interface Stop {
  id: StopId;
  guide: { name: string; lower: string; cue: string; steps: { title: string; detail: string }[]; avoid: string[]; alt: string };
  unit: Unit;
  reading: (readings: string[]) => SiteReading;
  error: (text: string) => string | null;
  notes: { agreed: string; apart: (gap: string) => string; still: string; hint: string };
}

const STOPS: Stop[] = [
  ...measureSites.map(
    (site): Stop => ({
      id: site.id,
      guide: site,
      unit: "in",
      reading: siteReading,
      error: siteValueError,
      notes: {
        agreed: "the average of your two closest readings",
        apart: (gap) => `These are ${gap} in apart — more than ⅜ in. Re-wrap and take another reading.`,
        still: "Still more than ⅜ in apart. Re-wrap and correct the reading that looks off.",
        hint: "Read to the nearest ⅛ inch (one small mark). Two readings keep it honest.",
      },
    })
  ),
  {
    id: "weight",
    guide: weighIn,
    unit: "kg",
    reading: weightReading,
    error: weightValueError,
    notes: {
      agreed: "the average of your two closest weigh-ins",
      apart: (gap) => `These are ${gap} kg apart — more than 0.2 kg. Step off, step back on and weigh again.`,
      still: "Still more than 0.2 kg apart. Weigh again and correct the reading that looks off.",
      hint: "Read it to 0.1 kg once the number stops changing. Two weigh-ins keep it honest.",
    },
  },
];
const WEIGHT_INDEX = STOPS.length - 1;

function stopNote(stop: Stop, readings: Readings, serverError: string | undefined): { text: string; tone: "ok" | "warn" | "hint" } {
  if (serverError) return { text: serverError, tone: "warn" };
  const invalid = readings.find((r) => r.trim() && stop.error(r));
  if (invalid) return { text: stop.error(invalid)!, tone: "warn" };
  const r = stop.reading(readings);
  if (r.value !== null) return { text: `${r.value.toFixed(1)} ${stop.unit} — ${stop.notes.agreed}`, tone: "ok" };
  if (r.needsThird) return { text: stop.notes.apart(r.gap!.toFixed(1)), tone: "warn" };
  if (r.gap !== null) return { text: stop.notes.still, tone: "warn" };
  return { text: stop.notes.hint, tone: "hint" };
}

const TONES = {
  ok: { bg: colors.sage, ink: colors.sageInk },
  warn: { bg: colors.coral, ink: colors.coralInk },
  hint: { bg: "#FBF3EA", ink: colors.secondary },
};

function FloorCard() {
  return (
    <View style={{ backgroundColor: colors.blushTint, borderRadius: 22, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 6, marginTop: 14 }}>
      <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 12, color: colors.roseInk, paddingHorizontal: 12, marginBottom: 4 }}>
        Where should the scale go?
      </Text>
      <FloorFigure />
      <Body size={12.5} color={colors.roseInk} style={{ paddingHorizontal: 12 }}>
        A hard, level floor, in the same spot every time. A rug lets the scale sink and an uneven spot tilts it, and both change the number.
      </Body>
    </View>
  );
}

function StopStep({ stop, model, readings, setReading, serverError, editable }: {
  stop: Stop;
  model: BodyModel;
  readings: Readings;
  setReading: (slot: number, value: string) => void;
  serverError?: string;
  editable: boolean;
}) {
  const { guide, unit } = stop;
  const showThird = stop.reading(readings).needsThird || !!readings[2];
  const note = stopNote(stop, readings, serverError);
  const tone = TONES[note.tone];
  const site = measureSites.find((s) => s.id === stop.id);
  return (
    <Animated.View entering={rise}>
      {site ? <SiteFigure site={site} model={model} /> : <WeightFigure model={model} label={guide.alt} />}
      <View style={{ marginTop: 18 }}>
        <Eyebrow>{site ? `Measure your ${guide.lower}` : "Weigh yourself"}</Eyebrow>
      </View>
      <Heading size={26}>{guide.name}</Heading>
      <View style={{ alignSelf: "flex-start", backgroundColor: colors.blushTint, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10, marginTop: 6 }}>
        <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 12.5, color: colors.roseInk }}>{guide.cue}</Text>
      </View>

      <View style={{ gap: 10, marginTop: 14 }}>
        {guide.steps.map((s, i) => (
          <Animated.View key={s.title} entering={FadeInDown.duration(300).delay(100 + i * 70)}>
            <Numbered n={i + 1} size={22}>
              <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 13.5, color: colors.ink }}>{s.title}</Text>
              <Body size={13.5} color="#4A4557">
                {s.detail}
              </Body>
            </Numbered>
          </Animated.View>
        ))}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12, alignItems: "center" }}>
        <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 10.5, letterSpacing: 1.2, color: colors.coralInk, marginRight: 2 }}>AVOID</Text>
        {guide.avoid.map((a) => (
          <View key={a} style={{ backgroundColor: colors.coral, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 }}>
            <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 12, color: colors.coralInk }}>{a}</Text>
          </View>
        ))}
      </View>

      {!site && <FloorCard />}

      <Animated.View
        layout={LinearTransition.duration(220)}
        style={{ backgroundColor: colors.card, borderWidth: 1.5, borderColor: serverError ? colors.coralInk : colors.hairline, borderRadius: 22, padding: 14, marginTop: 16 }}
      >
        <View style={{ flexDirection: "row", gap: 12 }}>
          <ReadingField label="READING 1" unit={unit} value={readings[0]} onChange={(v) => setReading(0, v)} editable={editable} />
          <View style={{ width: 1, backgroundColor: colors.hairline }} />
          <ReadingField label="READING 2" unit={unit} value={readings[1]} onChange={(v) => setReading(1, v)} editable={editable} />
        </View>
        {showThird && (
          <Animated.View entering={FadeInDown.duration(250)} style={{ borderTopWidth: 1, borderColor: colors.hairline, marginTop: 10, paddingTop: 10 }}>
            <ReadingField label="READING 3" unit={unit} value={readings[2]} onChange={(v) => setReading(2, v)} editable={editable} warn />
          </Animated.View>
        )}
        <View style={{ marginTop: 10, backgroundColor: tone.bg, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 }}>
          <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 12.5, lineHeight: 18, color: tone.ink }}>{note.text}</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

export default function Measure() {
  const navigation = useNavigation<RootNav>();
  const { data } = useAppState();
  const answers = useQuestionnaire().data?.answers;
  const history = useMeasurements();
  const [step, setStep] = useState<Step>("model");
  const [picked, setPicked] = useState<BodyModel | null>(null);
  const model: BodyModel = picked ?? answers?.sex ?? data.gender ?? "female";
  const [siteIndex, setSiteIndex] = useState(0);
  const [readings, setReadings] = useState<Partial<Record<StopId, Readings>>>({});
  const [siteErrors, setSiteErrors] = useState<Partial<Record<StopId, string>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Set when the server rejected some sites: once they're fixed, Next saves straight away.
  const [rejected, setRejected] = useState(false);
  // The weigh-in was skipped (no scale to hand): saved without a weight.
  const [skipWeight, setSkipWeight] = useState(false);
  const stop = STOPS[siteIndex];
  const isLast = siteIndex === WEIGHT_INDEX;
  const isBaseline = history.data?.length === 0;
  const valueOf = (s: Stop) => s.reading(readings[s.id] ?? NO_READINGS).value;
  const siteValue = valueOf(stop);
  const nextInvalid = STOPS.findIndex((s, i) => i > siteIndex && siteErrors[s.id]);
  const willSave = nextInvalid < 0 && (isLast || rejected);

  // Each step and site starts at the top.
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step, siteIndex]);

  const setReading = (slot: number, value: string) => {
    setReadings((all) => {
      const next = [...(all[stop.id] ?? NO_READINGS)] as Readings;
      next[slot] = value;
      return { ...all, [stop.id]: next };
    });
    setSiteErrors((e) => ({ ...e, [stop.id]: undefined }));
  };

  const save = async (withWeight: boolean) => {
    const sites = Object.fromEntries(STOPS.slice(0, WEIGHT_INDEX).map((s) => [s.id, valueOf(s)])) as SiteValues;
    const weight = withWeight ? valueOf(STOPS[WEIGHT_INDEX]) : null;
    setSkipWeight(!withWeight);
    setSaving(true);
    setSaveError(null);
    try {
      await saveMeasurement(sites, weight ?? undefined);
    } catch (e) {
      const errors: Partial<Record<StopId, string>> = { ...siteErrorsOf(e), weight: weightErrorOf(e) };
      const firstInvalid = STOPS.findIndex((s) => errors[s.id]);
      if (firstInvalid >= 0) {
        setSiteErrors(errors);
        setSiteIndex(firstInvalid);
        setRejected(true);
      } else {
        setSaveError(userMessage(e));
      }
      return;
    } finally {
      setSaving(false);
    }
    navigation.navigate("MeasureDone");
  };

  const onNext = () => {
    if (step === "model") return setStep("prep");
    if (step === "prep") return setStep("sites");
    if (siteValue === null) return;
    // A site fixed after a failed save goes straight to the next one the server rejected.
    if (nextInvalid >= 0) setSiteIndex(nextInvalid);
    else if (willSave) void save(siteIndex === WEIGHT_INDEX || !skipWeight);
    else setSiteIndex(siteIndex + 1);
  };

  const onBack = () => {
    if (saving) return;
    if (step === "model") navigation.goBack();
    else if (step === "prep") setStep("model");
    else if (siteIndex === 0) setStep("prep");
    else setSiteIndex(siteIndex - 1);
  };

  const label =
    step === "model"
      ? "Start measuring"
      : step === "prep"
        ? "I’m ready — start measuring"
        : !willSave
          ? siteIndex === WEIGHT_INDEX - 1
            ? "Next: weight"
            : "Next site"
          : saveError
            ? "Try again"
            : isBaseline
              ? "Save baseline"
              : "Save measurements";

  return (
    <ScreenScaffold
      scrollRef={scrollRef}
      header={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <BackButton onPress={onBack} />
          {step === "sites" && (
            <>
              <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 12, color: colors.muted }}>
                {siteIndex + 1} of {STOPS.length}
              </Text>
              <View style={{ marginLeft: "auto", flexDirection: "row", gap: 5, alignItems: "center" }}>
                {STOPS.map((s, i) => (
                  <Animated.View
                    key={s.id}
                    layout={LinearTransition.duration(250)}
                    style={{
                      width: i === siteIndex ? 24 : 7,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: i === siteIndex ? colors.rose : siteErrors[s.id] ? colors.coralInk : valueOf(s) !== null ? colors.blush : colors.hairline,
                    }}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      }
      footer={
        <>
          {saveError && (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
              <Ionicons name="alert-circle" size={18} color={colors.coralInk} style={{ marginTop: 2 }} />
              <Body color={colors.coralInk} size={14} style={{ flex: 1 }}>
                {saveError} Your numbers are kept.
              </Body>
            </View>
          )}
          <PillButton label={label} onPress={onNext} disabled={step === "sites" && siteValue === null} loading={saving} />
          {step === "sites" && isLast && !saving && (
            <TextButton label="No scale to hand? Save without weight" color={colors.secondary} onPress={() => void save(false)} />
          )}
        </>
      }
    >
      {step === "model" && <ModelStep model={model} onPick={setPicked} optional={!!answers && !isWeightManagement(answers)} />}
      {step === "prep" && <PrepStep />}
      {step === "sites" && (
        <StopStep
          key={stop.id}
          stop={stop}
          model={model}
          readings={readings[stop.id] ?? NO_READINGS}
          setReading={setReading}
          serverError={siteErrors[stop.id]}
          editable={!saving}
        />
      )}
    </ScreenScaffold>
  );
}
