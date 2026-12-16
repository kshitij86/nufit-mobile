import React from "react";
import { Text, View, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { programmeArt } from "../assets/programmeArt";
import { Programme } from "../types";

/**
 * A programme's illustration, cropped to fill `style`'s box (a wide banner or a square tile).
 * Each is drawn on its own background colour. A programme whose category matches no illustration
 * gets its tint, with the category written on it when `label` is set.
 */
export default function ProgrammeArt({ programme, style, label = false }: { programme: Programme; style: ViewStyle; label?: boolean }) {
  const art = programme.art ? programmeArt[programme.art] : null;
  if (!art) {
    return (
      <View testID="programme-art-fallback" style={[{ backgroundColor: programme.tintBg, alignItems: "center", justifyContent: "center" }, style]}>
        {label && (
          <Text style={{ color: programme.tintInk, fontFamily: "Nunito_800ExtraBold", fontSize: 11, letterSpacing: 1 }}>{programme.artLabel}</Text>
        )}
      </View>
    );
  }
  return (
    <View
      testID={`programme-art-${programme.art}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={art.alt}
      style={[{ backgroundColor: art.bg, overflow: "hidden" }, style]}
    >
      <SvgXml xml={art.xml} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
    </View>
  );
}
