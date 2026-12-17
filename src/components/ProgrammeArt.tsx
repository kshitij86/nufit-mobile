import React from "react";
import { Text, View, type ViewStyle } from "react-native";
import Svg from "react-native-svg";
import { keyframes, programmeArt } from "../assets/programmeArt";
import { ArtTree, useArtClock } from "./designArt/ArtSvg";
import { Programme } from "../types";

/**
 * A programme's illustration from the design, cropped to fill `style`'s box (a wide banner or a
 * square tile) and animated as in the design: swaying, bobbing, steam rising, and so on. With
 * the phone's Reduce Motion on, it holds still. Each is drawn on its own background colour. A
 * programme whose category matches no illustration gets its tint, with the category written on
 * it when `label` is set.
 */
export default function ProgrammeArt({ programme, style, label = false }: { programme: Programme; style: ViewStyle; label?: boolean }) {
  const art = programme.art ? programmeArt[programme.art] : null;
  const clock = useArtClock(!!art && art.motions.length > 0);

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
      <Svg width="100%" height="100%" viewBox={art.viewBox} preserveAspectRatio="xMidYMid slice">
        <ArtTree tree={art.tree} motions={art.motions} keyframes={keyframes} clock={clock} />
      </Svg>
    </View>
  );
}
