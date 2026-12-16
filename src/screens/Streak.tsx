import React, { useEffect, useState } from "react";
import { View, Text, Pressable, Animated } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../theme/colors";
import PillButton from "../components/PillButton";
import ResourceState from "../components/ResourceState";
import { useStreak } from "../services/journey";
import { RootNav } from "../navigation/types";

const DAY_LABELS = ["6 days ago", "5 days ago", "4 days ago", "3 days ago", "2 days ago", "Yesterday", "Today"];

export default function Streak() {
  const navigation = useNavigation<RootNav>();
  const streakResource = useStreak();
  const streak = streakResource.data;
  const [pulse] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 2800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.92, duration: 2800, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.blushTint }}>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 24 }}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.6)", alignItems: "center", justifyContent: "center", marginTop: 8 }}
        >
          <Ionicons name="close" size={22} color={colors.ink} />
        </Pressable>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          {!streak ? (
            <ResourceState resource={streakResource} />
          ) : (
            <>
              <Animated.View
                style={{
                  width: 180,
                  height: 180,
                  borderRadius: 90,
                  backgroundColor: colors.rose,
                  alignItems: "center",
                  justifyContent: "center",
                  transform: [{ scale: pulse }],
                  marginBottom: 26,
                }}
              >
                <Text style={{ fontFamily: "Outfit_800ExtraBold", fontSize: 56, color: colors.roseInk }}>{streak.days}</Text>
                <Text style={{ fontFamily: "Nunito_700Bold", fontSize: 14, color: colors.roseInk }}>steady days</Text>
              </Animated.View>

              <Text style={{ fontFamily: "Outfit_700Bold", fontSize: 24, color: colors.ink, textAlign: "center", marginBottom: 12 }}>
                {streak.headline}
              </Text>
              <Text style={{ fontFamily: "Nunito_400Regular", fontSize: 15, color: colors.secondary, textAlign: "center", lineHeight: 22, marginBottom: 22 }}>
                {streak.body}
              </Text>

              <View style={{ flexDirection: "row", gap: 8 }}>
                {streak.week.map((opened, i) => (
                  <View
                    key={i}
                    accessibilityLabel={`${DAY_LABELS[i]}: ${opened ? "opened" : "missed"}`}
                    style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: opened ? colors.rose : colors.hairline }}
                  />
                ))}
              </View>
            </>
          )}
        </View>

        <View style={{ paddingBottom: 20 }}>
          <PillButton label="Back to today" onPress={() => navigation.navigate("MainTabs")} />
        </View>
      </SafeAreaView>
    </View>
  );
}
