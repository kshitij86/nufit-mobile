import React, { useEffect, useState } from "react";
import { View, Text, Animated } from "react-native";
import Reanimated, { FadeInDown } from "react-native-reanimated";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme/colors";
import ScreenScaffold from "../components/ScreenScaffold";
import PillButton from "../components/PillButton";
import { Body, Card, Divider, Heading } from "../components/Primitives";
import { measureSites } from "../data/measureSites";
import ResourceState from "../components/ResourceState";
import { useMeasurements } from "../services/measurements";
import { formatDay, formatInchesChange, formatKgChange } from "../utils/format";
import { RootNav } from "../navigation/types";

export default function MeasureDone() {
  const navigation = useNavigation<RootNav>();
  const history = useMeasurements();
  const [latest, previous] = history.data ?? [];
  // The last weigh-in before this one, which may be older than the previous entry.
  const previousWeight = history.data?.slice(1).find((m) => m.weightKg !== null)?.weightKg ?? null;
  const rows: { name: string; value: string; change: string | null }[] = latest
    ? [
        ...measureSites.map((site) => ({
          name: site.name,
          value: `${latest.sites[site.id].toFixed(1)} in`,
          change: previous ? formatInchesChange(latest.sites[site.id] - previous.sites[site.id]) : null,
        })),
        ...(latest.weightKg !== null
          ? [{
              name: "Weight",
              value: `${latest.weightKg.toFixed(1)} kg`,
              change: previousWeight !== null ? formatKgChange(latest.weightKg - previousWeight) : null,
            }]
          : []),
      ]
    : [];
  const [scale] = useState(() => new Animated.Value(0.7));

  useEffect(() => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.07, duration: 220, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 140, useNativeDriver: true }),
    ]).start();
  }, [scale]);

  return (
    <ScreenScaffold
      footer={<PillButton label="Open my day" onPress={() => navigation.navigate("Mood")} />}
    >
      <Animated.View
        style={{
          alignSelf: "center",
          marginTop: 30,
          marginBottom: 16,
          transform: [{ scale }],
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: colors.sageStrong,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="checkmark" size={32} color="#fff" />
      </Animated.View>

      <Heading size={24}>{previous ? "Measurements saved" : "Baseline saved"}</Heading>
      <Body style={{ marginTop: 10, marginBottom: 20 }}>
        {previous
          ? `Compared with your last entry on ${formatDay(previous.createdOn)}. Re-measure at the same time of day, on the same day of the week.`
          : "These numbers are what your fortnightly review is measured against. Re-measure at the same time of day, on the same day of the week."}
      </Body>

      <Card>
        {!latest ? (
          <ResourceState resource={history} />
        ) : (
          rows.map((row, i) => (
            <Reanimated.View key={row.name} entering={FadeInDown.duration(300).delay(250 + i * 70)}>
              <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12 }}>
                <Text style={{ fontFamily: "Nunito_700Bold", color: colors.ink, fontSize: 15, flex: 1 }}>{row.name}</Text>
                {row.change && (
                  <Text style={{ fontFamily: "Nunito_700Bold", color: colors.muted, fontSize: 13, marginRight: 12 }}>{row.change}</Text>
                )}
                <Text style={{ fontFamily: "Outfit_700Bold", color: colors.roseText, fontSize: 15 }}>{row.value}</Text>
              </View>
              {i < rows.length - 1 && <Divider />}
            </Reanimated.View>
          ))
        )}
      </Card>
    </ScreenScaffold>
  );
}
