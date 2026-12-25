import React, { useContext } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { BottomTabBarHeightCallbackContext, BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme/colors";
import { isGlassAvailable } from "../theme/glass";
import GlassSurface from "../components/GlassSurface";
import { useAppState } from "../state/AppState";

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  Today: "sunny",
  Move: "barbell",
  Kitchen: "restaurant",
  Journey: "trending-up",
};

const ADD_SIZE = 56;
const BADGE_SIZE = 34;
const BADGE_RADIUS = BADGE_SIZE / 2;

// Translucent, so the glass bar still shows through the active tab's highlight.
const ACTIVE_ON_GLASS = "rgba(235,163,182,0.35)";
// Darker on glass, where content passes behind the labels.
const idleColor = isGlassAvailable ? colors.secondary : colors.muted;

function TabItem({ label, focused, onPress }: { label: string; focused: boolean; onPress: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 6 }}>
      <Pressable
        onPress={onPress}
        hitSlop={{ top: 10, bottom: 10, left: 20, right: 20 }}
        android_ripple={{ color: colors.blushTint, borderless: true, radius: BADGE_RADIUS }}
      >
        <View
          style={{
            width: BADGE_SIZE,
            height: BADGE_SIZE,
            borderRadius: BADGE_RADIUS,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: !focused ? "transparent" : isGlassAvailable ? ACTIVE_ON_GLASS : colors.blushTint,
          }}
        >
          <Ionicons name={icons[label]} size={18} color={focused ? colors.roseText : idleColor} />
        </View>
      </Pressable>
      <Text
        style={{
          fontFamily: focused ? "Nunito_800ExtraBold" : "Nunito_600SemiBold",
          fontSize: 11,
          color: focused ? colors.roseText : idleColor,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export default function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const { setQuickLogOpen } = useAppState();
  const routes = state.routes;
  const left = routes.slice(0, 2);
  const right = routes.slice(2, 4);

  const tabs = (
    <>
      {left.map((route, i) => (
        <TabItem
          key={route.key}
          label={route.name}
          focused={state.index === i}
          onPress={() => navigation.navigate(route.name)}
        />
      ))}

      <View style={{ width: 64, alignItems: "center", justifyContent: "center" }}>
        <Pressable
          onPress={() => setQuickLogOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Quick log"
          style={isGlassAvailable ? undefined : { position: "absolute", bottom: 14 }}
        >
          <GlassSurface
            fallbackColor={colors.rose}
            tint={colors.rose}
            interactive
            style={[
              { width: ADD_SIZE, height: ADD_SIZE, borderRadius: ADD_SIZE / 2, alignItems: "center", justifyContent: "center" },
              !isGlassAvailable && {
                shadowColor: colors.roseShadow,
                shadowOpacity: 0.22,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 8 },
                elevation: 6,
              },
            ]}
          >
            <Ionicons name="add" size={28} color={colors.roseInk} />
          </GlassSurface>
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
    </>
  );

  if (isGlassAvailable) {
    // A capsule floating over the screens: content scrolls behind it and bends at its edges.
    return (
      <View
        pointerEvents="box-none"
        onLayout={(e) => reportHeight?.(e.nativeEvent.layout.height)}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom - 10, 12),
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 4, paddingHorizontal: 8 }}>
          <GlassSurface fallbackColor={colors.card} style={[StyleSheet.absoluteFill, { borderRadius: 36 }]} />
          {tabs}
        </View>
      </View>
    );
  }

  return (
    <View
      onLayout={(e) => reportHeight?.(e.nativeEvent.layout.height)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.card,
        paddingBottom: insets.bottom || 10,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
      }}
    >
      {tabs}
    </View>
  );
}
