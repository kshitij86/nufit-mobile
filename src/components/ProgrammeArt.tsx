import React, { useEffect } from "react";
import { Text, View, type ViewStyle } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";
import Animated, {
  useAnimatedProps,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { keyframes, programmeArt, type ArtMotion, type ArtNode } from "../assets/programmeArt";
import { frameAt } from "./programmeArt/motion";
import { Programme } from "../types";

const SHAPES = { g: G, circle: Circle, ellipse: Ellipse, path: Path, rect: Rect, text: SvgText } as const;
type Tag = keyof typeof SHAPES;

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** One element moving as the design animates it, driven by the illustration's clock. */
function Moving({ node, motion, clock, children }: { node: ArtNode; motion: ArtMotion; clock: SharedValue<number>; children: React.ReactNode }) {
  const kf = keyframes[motion.kf];
  const props = useAnimatedProps(() => {
    const f = frameAt(motion, kf, clock.value);
    const out: { matrix?: number[]; opacity?: number; strokeDashoffset?: number } = {};
    if (f.matrix) out.matrix = f.matrix;
    if (f.opacity !== null) out.opacity = f.opacity;
    if (f.dash !== null) out.strokeDashoffset = f.dash;
    return out;
  });

  // A flowing dashed line animates the shape itself; everything else moves inside a group.
  if (kf.dash) {
    return node.t === "ellipse" ? <AnimatedEllipse {...node.a} animatedProps={props} /> : <AnimatedPath {...node.a} animatedProps={props} />;
  }
  const Shape = SHAPES[node.t as Tag];
  return (
    <AnimatedG animatedProps={props}>
      <Shape {...node.a}>{children}</Shape>
    </AnimatedG>
  );
}

function renderNodes(nodes: (ArtNode | string)[] | undefined, motions: ArtMotion[], clock: SharedValue<number>): React.ReactNode {
  return nodes?.map((node, i) => {
    if (typeof node === "string") return node;
    const children = renderNodes(node.c, motions, clock);
    if (node.m !== undefined) {
      return (
        <Moving key={i} node={node} motion={motions[node.m]} clock={clock}>
          {children}
        </Moving>
      );
    }
    const Shape = SHAPES[node.t as Tag];
    return (
      <Shape key={i} {...node.a}>
        {children}
      </Shape>
    );
  });
}

/**
 * A programme's illustration from the design, cropped to fill `style`'s box (a wide banner or a
 * square tile) and animated as in the design: swaying, bobbing, steam rising, and so on. With
 * the phone's Reduce Motion on, it holds still. Each is drawn on its own background colour. A
 * programme whose category matches no illustration gets its tint, with the category written on
 * it when `label` is set.
 */
export default function ProgrammeArt({ programme, style, label = false }: { programme: Programme; style: ViewStyle; label?: boolean }) {
  const art = programme.art ? programmeArt[programme.art] : null;
  const reduceMotion = useReducedMotion();
  // Seconds since the illustration appeared; below zero it stays at rest.
  const clock = useSharedValue(-1);
  const ticker = useFrameCallback((frame) => {
    clock.set(frame.timeSinceFirstFrame / 1000);
  }, false);

  const animated = !!art && !reduceMotion && art.motions.length > 0;
  useEffect(() => {
    ticker.setActive(animated);
    if (!animated) clock.set(-1);
  }, [animated, ticker, clock]);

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
        {renderNodes(art.tree, art.motions, clock)}
      </Svg>
    </View>
  );
}
