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
import { formatDay, formatInchesChange } from "../utils/format";
import { RootNav } from "../navigation/types";

export default function MeasureDone() {
  const navigation = useNavigation<RootNav>();
  const history = useMeasurements();
  const [latest, previous] = history.data ?? [];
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
          : "These six numbers are what your fortnightly review is measured against. Re-measure at the same time of day, on the same day of the week."}
      </Body>

      <Card>
        {!latest ? (
          <ResourceState resource={history} />
        ) : (
          measureSites.map((site, i) => (
            <Reanimated.View key={site.id} entering={FadeInDown.duration(300).delay(250 + i * 70)}>
              <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12 }}>
                <Text style={{ fontFamily: "Nunito_700Bold", color: colors.ink, fontSize: 15, flex: 1 }}>{site.name}</Text>
                {previous && (
                  <Text style={{ fontFamily: "Nunito_700Bold", color: colors.muted, fontSize: 13, marginRight: 12 }}>
                    {formatInchesChange(latest.sites[site.id] - previous.sites[site.id])}
                  </Text>
                )}
                <Text style={{ fontFamily: "Outfit_700Bold", color: colors.roseText, fontSize: 15 }}>
                  {latest.sites[site.id].toFixed(1)} in
                </Text>
              </View>
              {i < measureSites.length - 1 && <Divider />}
            </Reanimated.View>
          ))
        )}
      </Card>
    </ScreenScaffold>
  );
}
