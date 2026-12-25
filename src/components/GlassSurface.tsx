import React from "react";
import { ColorValue, View, ViewProps } from "react-native";
import { GlassView } from "expo-glass-effect";
import { isGlassAvailable } from "../theme/glass";

/**
 * Liquid Glass on iOS 26+, a flat `fallbackColor` fill everywhere else. For controls and sheets that
 * float over content; content cards stay solid so they're easy to read.
 */
export default function GlassSurface({
  fallbackColor,
  tint,
  interactive = false,
  style,
  children,
  ...rest
}: ViewProps & { fallbackColor: ColorValue; tint?: ColorValue; interactive?: boolean }) {
  if (!isGlassAvailable) {
    return (
      <View {...rest} style={[{ backgroundColor: fallbackColor }, style]}>
        {children}
      </View>
    );
  }
  return (
    // The palette is light only, so the glass is too, whatever the phone is set to.
    <GlassView {...rest} glassEffectStyle="regular" colorScheme="light" tintColor={tint} isInteractive={interactive} style={style}>
      {children}
    </GlassView>
  );
}
