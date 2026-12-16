import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { colors } from "../theme/colors";
import ScreenScaffold from "../components/ScreenScaffold";
import PillButton from "../components/PillButton";
import { BackButton, Body, Eyebrow, Heading } from "../components/Primitives";
import { SiteFigure, TensionFigure } from "../components/MeasureArt";
import { measurePrep, measureSites } from "../data/measureSites";
import { useAppState } from "../state/AppState";
import { isWeightManagement, useQuestionnaire } from "../services/questionnaire";
import { RootNav } from "../navigation/types";
import { userMessage } from "../services/http";
import { saveMeasurement, siteErrorsOf, siteReading, siteValueError, SiteValues, useMeasurements } from "../services/measurements";
import { MeasureSiteId } from "../types";
import type { BodyModel } from "../assets/measureArt";
import { decimalInput } from "../utils/numericInput";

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
        Dr. Kanika compares these six numbers every fortnight, so measuring the same way each time matters more than anything else.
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

function ReadingField({ label, value, onChange, editable, warn }: { label: string; value: string; onChange: (v: string) => void; editable: boolean; warn?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 0.7, color: warn ? colors.coralInk : colors.muted }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 5 }}>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(decimalInput(t))}
          editable={editable}
          keyboardType="decimal-pad"
          placeholder="0.0"
          placeholderTextColor={colors.faint}
          accessibilityLabel={`${label.toLowerCase()} in inches`}
          style={{ minWidth: 74, paddingVertical: 4, fontFamily: "Outfit_600SemiBold", fontSize: 24, color: colors.ink }}
        />
        <Text style={{ fontFamily: "Nunito_600SemiBold", fontSize: 13, color: colors.secondary }}>in</Text>
      </View>
    </View>
  );
}

function siteNote(readings: Readings, serverError: string | undefined): { text: string; tone: "ok" | "warn" | "hint" } {
  if (serverError) return { text: serverError, tone: "warn" };
  const invalid = readings.find((r) => r.trim() && siteValueError(r));
  if (invalid) return { text: siteValueError(invalid)!, tone: "warn" };
  const r = siteReading(readings);
  if (r.value !== null) return { text: `${r.value.toFixed(1)} in — the average of your two closest readings`, tone: "ok" };
  if (r.needsThird) return { text: `These are ${r.gap!.toFixed(1)} in apart — more than ⅜ in. Re-wrap and take another reading.`, tone: "warn" };
  if (r.gap !== null) return { text: "Still more than ⅜ in apart. Re-wrap and correct the reading that looks off.", tone: "warn" };
  return { text: "Read to the nearest ⅛ inch (one small mark). Two readings keep it honest.", tone: "hint" };
}

const TONES = {
  ok: { bg: colors.sage, ink: colors.sageInk },
  warn: { bg: colors.coral, ink: colors.coralInk },
  hint: { bg: "#FBF3EA", ink: colors.secondary },
};

function SiteStep({ index, model, readings, setReading, serverError, editable }: {
  index: number;
  model: BodyModel;
  readings: Readings;
  setReading: (slot: number, value: string) => void;
  serverError?: string;
  editable: boolean;
}) {
  const site = measureSites[index];
  const showThird = siteReading(readings).needsThird || !!readings[2];
  const note = siteNote(readings, serverError);
  const tone = TONES[note.tone];
  return (
    <Animated.View key={site.id} entering={rise}>
      <SiteFigure site={site} model={model} />
      <View style={{ marginTop: 18 }}>
        <Eyebrow>Measure your {site.lower}</Eyebrow>
      </View>
      <Heading size={26}>{site.name}</Heading>
      <View style={{ alignSelf: "flex-start", backgroundColor: colors.blushTint, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10, marginTop: 6 }}>
        <Text style={{ fontFamily: "Nunito_800ExtraBold", fontSize: 12.5, color: colors.roseInk }}>{site.cue}</Text>
      </View>

      <View style={{ gap: 10, marginTop: 14 }}>
        {site.steps.map((s, i) => (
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
        {site.avoid.map((a) => (
          <View key={a} style={{ backgroundColor: colors.coral, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 }}>
            <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 12, color: colors.coralInk }}>{a}</Text>
          </View>
        ))}
      </View>

      <Animated.View
        layout={LinearTransition.duration(220)}
        style={{ backgroundColor: colors.card, borderWidth: 1.5, borderColor: serverError ? colors.coralInk : colors.hairline, borderRadius: 22, padding: 14, marginTop: 16 }}
      >
        <View style={{ flexDirection: "row", gap: 12 }}>
          <ReadingField label="READING 1" value={readings[0]} onChange={(v) => setReading(0, v)} editable={editable} />
          <View style={{ width: 1, backgroundColor: colors.hairline }} />
          <ReadingField label="READING 2" value={readings[1]} onChange={(v) => setReading(1, v)} editable={editable} />
        </View>
        {showThird && (
          <Animated.View entering={FadeInDown.duration(250)} style={{ borderTopWidth: 1, borderColor: colors.hairline, marginTop: 10, paddingTop: 10 }}>
            <ReadingField label="READING 3" value={readings[2]} onChange={(v) => setReading(2, v)} editable={editable} warn />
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
  const [readings, setReadings] = useState<Partial<Record<MeasureSiteId, Readings>>>({});
  const [siteErrors, setSiteErrors] = useState<Partial<Record<MeasureSiteId, string>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Set when the server rejected some sites: once they're fixed, Next saves straight away.
  const [rejected, setRejected] = useState(false);
  const site = measureSites[siteIndex];
  const isLast = siteIndex === measureSites.length - 1;
  const isBaseline = history.data?.length === 0;
  const valueOf = (id: MeasureSiteId) => siteReading(readings[id] ?? NO_READINGS).value;
  const siteValue = valueOf(site.id);
  const nextInvalid = measureSites.findIndex((s, i) => i > siteIndex && siteErrors[s.id]);
  const willSave = nextInvalid < 0 && (isLast || rejected);

  // Each step and site starts at the top.
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step, siteIndex]);

  const setReading = (slot: number, value: string) => {
    setReadings((all) => {
      const next = [...(all[site.id] ?? NO_READINGS)] as Readings;
      next[slot] = value;
      return { ...all, [site.id]: next };
    });
    setSiteErrors((e) => ({ ...e, [site.id]: undefined }));
  };

  const save = async () => {
    const sites = Object.fromEntries(measureSites.map((s) => [s.id, valueOf(s.id)])) as SiteValues;
    setSaving(true);
    setSaveError(null);
    try {
      await saveMeasurement(sites);
    } catch (e) {
      const errors = siteErrorsOf(e);
      const firstInvalid = measureSites.findIndex((s) => errors[s.id]);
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
    else if (willSave) void save();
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
          ? "Next site"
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
                {siteIndex + 1} of {measureSites.length}
              </Text>
              <View style={{ marginLeft: "auto", flexDirection: "row", gap: 5, alignItems: "center" }}>
                {measureSites.map((s, i) => (
                  <Animated.View
                    key={s.id}
                    layout={LinearTransition.duration(250)}
                    style={{
                      width: i === siteIndex ? 24 : 7,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: i === siteIndex ? colors.rose : siteErrors[s.id] ? colors.coralInk : valueOf(s.id) !== null ? colors.blush : colors.hairline,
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
        </>
      }
    >
      {step === "model" && <ModelStep model={model} onPick={setPicked} optional={!!answers && !isWeightManagement(answers)} />}
      {step === "prep" && <PrepStep />}
      {step === "sites" && (
        <SiteStep
          key={site.id}
          index={siteIndex}
          model={model}
          readings={readings[site.id] ?? NO_READINGS}
          setReading={setReading}
          serverError={siteErrors[site.id]}
          editable={!saving}
        />
      )}
    </ScreenScaffold>
  );
}
