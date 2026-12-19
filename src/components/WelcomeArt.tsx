import React from "react";
import { View, type ViewStyle } from "react-native";
import Svg from "react-native-svg";
import { welcomeArt, welcomeKeyframes } from "../assets/welcomeArt";
import { ArtTree, useArtClock } from "./designArt/ArtSvg";

/**
 * The welcome screen's morning ritual, from the design: she rises into place, then breathes, the
 * sun glows, steam curls off the cup, the tulsi sways, ripples spread round the lotus and motes
 * drift past the window. Cropped to fill `style`'s box; still with Reduce Motion on.
 */
export default function WelcomeArt({ style }: { style?: ViewStyle }) {
  const clock = useArtClock(true);
  return (
    <View
      testID="welcome-art"
      accessible
      accessibilityRole="image"
      accessibilityLabel={welcomeArt.alt}
      style={[{ backgroundColor: welcomeArt.bg, overflow: "hidden" }, style]}
    >
      <Svg width="100%" height="100%" viewBox={welcomeArt.viewBox} preserveAspectRatio="xMidYMid slice">
        <ArtTree tree={welcomeArt.tree} motions={welcomeArt.motions} keyframes={welcomeKeyframes} clock={clock} />
      </Svg>
    </View>
  );
}
