import React, { useEffect } from "react";
import type { ImageSourcePropType } from "react-native";
import { Circle, ClipPath, Defs, Ellipse, G, Image, Path, Rect, Text as SvgText } from "react-native-svg";
import Animated, {
  useAnimatedProps,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { frameAt } from "./motion";
import type { ArtMotion, ArtNode, Keyframes } from "./types";

const SHAPES = {
  g: G,
  circle: Circle,
  ellipse: Ellipse,
  path: Path,
  rect: Rect,
  text: SvgText,
  defs: Defs,
  clipPath: ClipPath,
  image: Image,
} as const;
type Tag = keyof typeof SHAPES;

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedPath = Animated.createAnimatedComponent(Path);

type Ctx = { motions: ArtMotion[]; keyframes: Record<string, Keyframes>; clock: SharedValue<number>; images?: Record<string, ImageSourcePropType> };

/**
 * A clock for a drawing's animations: seconds since it appeared while `animated` and the phone's
 * Reduce Motion is off, and -1 (everything at rest) otherwise.
 */
export function useArtClock(animated: boolean): SharedValue<number> {
  const reduceMotion = useReducedMotion();
  const clock = useSharedValue(-1);
  const ticker = useFrameCallback((frame) => {
    clock.set(frame.timeSinceFirstFrame / 1000);
  }, false);
  const running = animated && !reduceMotion;
  useEffect(() => {
    ticker.setActive(running);
    if (!running) clock.set(-1);
  }, [running, ticker, clock]);
  return clock;
}

function attrsOf(node: ArtNode, images: Ctx["images"]): Record<string, unknown> {
  if (node.t !== "image") return node.a;
  const source = images?.[node.a.href];
  if (!source) throw new Error(`No image for ${node.a.href}`);
  return { ...node.a, href: source };
}

/** One element moving as the design animates it, driven by the drawing's clock. */
function Moving({ node, motion, ctx, children }: { node: ArtNode; motion: ArtMotion; ctx: Ctx; children: React.ReactNode }) {
  const kf = ctx.keyframes[motion.kf];
  const { clock } = ctx;
  const props = useAnimatedProps(() => {
    const f = frameAt(motion, kf, clock.value);
    const out: { matrix?: number[]; opacity?: number; strokeDashoffset?: number } = {};
    if (f.matrix) out.matrix = f.matrix;
    if (f.opacity !== null) out.opacity = f.opacity;
    if (f.dash !== null) out.strokeDashoffset = f.dash;
    return out;
  });

  // A dash that flows or draws itself animates the shape; everything else moves inside a group.
  if (kf.dash) {
    return node.t === "ellipse" ? <AnimatedEllipse {...node.a} animatedProps={props} /> : <AnimatedPath {...node.a} animatedProps={props} />;
  }
  const Shape = SHAPES[node.t as Tag] as React.ComponentType<Record<string, unknown>>;
  return (
    <AnimatedG animatedProps={props}>
      <Shape {...attrsOf(node, ctx.images)}>{children}</Shape>
    </AnimatedG>
  );
}

function renderNodes(nodes: (ArtNode | string)[] | undefined, ctx: Ctx): React.ReactNode {
  return nodes?.map((node, i) => {
    if (typeof node === "string") return node;
    const children = renderNodes(node.c, ctx);
    if (node.m !== undefined) {
      return (
        <Moving key={i} node={node} motion={ctx.motions[node.m]} ctx={ctx}>
          {children}
        </Moving>
      );
    }
    const Shape = SHAPES[node.t as Tag] as React.ComponentType<Record<string, unknown>>;
    if (!Shape) throw new Error(`Unsupported SVG element <${node.t}>`);
    return (
      <Shape key={i} {...attrsOf(node, ctx.images)}>
        {children}
      </Shape>
    );
  });
}

/**
 * A drawing generated from the design (scripts/design_art.py), animated by `clock`. Goes inside
 * an <Svg> with the drawing's viewBox. `images` supplies the files its <image> elements name.
 */
export function ArtTree({ tree, ...ctx }: { tree: ArtNode[] } & Ctx) {
  return <>{renderNodes(tree, ctx)}</>;
}
