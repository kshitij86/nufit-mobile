import React from "react";
import { View, Text, Pressable } from "react-native";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassView, GlassContainer, isLiquidGlassAvailable } from "expo-glass-effect";
import { colors } from "../theme/colors";
import { useAppState } from "../state/AppState";

// Liquid Glass (UIGlassEffect/UIVisualEffectView) is only available on iOS 26+.
// `expo-glass-effect` already falls back to a plain View everywhere else, but we
// still need to branch on this so we supply a flat backgroundColor ourselves
// where there's no real glass material to render.
const isGlassAvailable = isLiquidGlassAvailable();

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  Today: "sunny",
  Move: "barbell",
  Kitchen: "restaurant",
  Journey: "trending-up",
};

const BADGE_SIZE = 34;
const BADGE_RADIUS = BADGE_SIZE / 2;

function TabItem({ label, focused, onPress }: { label: string; focused: boolean; onPress: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 6 }}>
      <Pressable
        onPress={onPress}
        hitSlop={{ top: 10, bottom: 10, left: 20, right: 20 }}
        android_ripple={{ color: colors.blushTint, borderless: true, radius: BADGE_RADIUS }}
      >
        <GlassView
          glassEffectStyle={isGlassAvailable ? (focused ? "regular" : "none") : undefined}
          tintColor={isGlassAvailable && focused ? colors.rose : undefined}
          isInteractive={isGlassAvailable}
          style={{
            width: BADGE_SIZE,
            height: BADGE_SIZE,
            borderRadius: BADGE_RADIUS,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: isGlassAvailable ? undefined : focused ? colors.blushTint : "transparent",
          }}
        >
          <Ionicons name={icons[label]} size={18} color={focused ? colors.roseText : colors.muted} />
        </GlassView>
      </Pressable>
      <Text
        style={{
          fontFamily: focused ? "Nunito_800ExtraBold" : "Nunito_600SemiBold",
          fontSize: 11,
          color: focused ? colors.roseText : colors.muted,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export default function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { setQuickLogOpen } = useAppState();
  const routes = state.routes;
  const left = routes.slice(0, 2);
  const right = routes.slice(2, 4);

  return (
    <GlassView
      glassEffectStyle={isGlassAvailable ? "regular" : undefined}
      tintColor={isGlassAvailable ? colors.card : undefined}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: isGlassAvailable ? undefined : colors.card,
        paddingBottom: insets.bottom || 10,
        paddingTop: 8,
        borderTopWidth: isGlassAvailable ? 0 : 1,
        borderTopColor: colors.hairline,
      }}
    >
      {/* GlassContainer lets the badge, FAB and tab highlights morph into one
          another as they approach, the way the system tab bar does on iOS 26+.
          It's a no-op view everywhere else. */}
      <GlassContainer
        spacing={20}
        style={{ flexDirection: "row", alignItems: "center", flex: 1 }}
      >
        {left.map((route, i) => (
          <TabItem
            key={route.key}
            label={route.name}
            focused={state.index === i}
            onPress={() => navigation.navigate(route.name)}
          />
        ))}

        <View style={{ width: 64, alignItems: "center" }}>
          <Pressable onPress={() => setQuickLogOpen(true)} style={{ position: "absolute", bottom: 14 }}>
            <GlassView
              glassEffectStyle={isGlassAvailable ? "regular" : undefined}
              tintColor={isGlassAvailable ? colors.rose : undefined}
              isInteractive={isGlassAvailable}
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: isGlassAvailable ? undefined : colors.rose,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: colors.roseShadow,
                shadowOpacity: isGlassAvailable ? 0 : 0.22,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 8 },
                elevation: isGlassAvailable ? 0 : 6,
              }}
            >
              <Ionicons name="add" size={28} color={colors.roseInk} />
            </GlassView>
          </Pressable>
        </View>

        {right.map((route, i) => (
          <TabItem
            key={route.key}
            label={route.name}
            focused={state.index === i + 2}
            onPress={() => navigation.navigate(route.name)}
          />
        ))}
      </GlassContainer>
    </GlassView>
  );
}
