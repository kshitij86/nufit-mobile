import React from "react";
import { View, type ImageSourcePropType, type ViewStyle } from "react-native";
import Svg from "react-native-svg";
import { measureFigures, measureKeyframes, measurePanel, tensionFigure, type BodyModel, type MeasureFigure } from "../assets/measureArt";
import { ArtTree, useArtClock } from "./designArt/ArtSvg";
import { MeasureSite } from "../types";

const photos: Record<BodyModel, ImageSourcePropType> = {
  female: require("../assets/measure/female.jpg"),
  male: require("../assets/measure/male.jpg"),
};

function Figure({ figure, label, style, testID }: { figure: MeasureFigure; label: string; style?: ViewStyle; testID: string }) {
  const clock = useArtClock(figure.motions.length > 0);
  const [, , w, h] = figure.viewBox.split(" ").map(Number);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[{ aspectRatio: w / h }, style]}>
      <Svg width="100%" height="100%" viewBox={figure.viewBox}>
        <ArtTree tree={figure.tree} motions={figure.motions} keyframes={measureKeyframes} clock={clock} images={photos} />
      </Svg>
    </View>
  );
}

/**
 * One site on the chosen body model, as in the design: landmarks appear on the photo, the tape
 * wraps round, the close-up shows exactly where, and the find / wrap / read steps light in turn.
 * The loop restarts for each site; with Reduce Motion on, everything is shown at once, still.
 */
export function SiteFigure({ site, model }: { site: MeasureSite; model: BodyModel }) {
  return (
    <View style={{ borderRadius: 28, overflow: "hidden", backgroundColor: measurePanel[model] }}>
      <Figure key={`${model}-${site.art}`} figure={measureFigures[model][site.art]} label={site.alt} testID={`measure-figure-${model}-${site.art}`} />
    </View>
  );
}

/** Too loose, just right (pulsing), too tight. */
export function TensionFigure() {
  return (
    <Figure
      figure={tensionFigure}
      testID="measure-tension"
      label="Tape tension: too loose sags away from the skin, just right lies flat without denting the skin, too tight pinches the skin"
    />
  );
}
