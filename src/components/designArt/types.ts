// The shapes scripts/design_art.py writes: an SVG symbol from the design as a node tree for
// react-native-svg, with the CSS animations its elements carry.

/** One SVG element: tag, attributes (camelCased), children; `m` indexes the drawing's motions. */
export type ArtNode = { t: string; a: Record<string, string>; c?: (ArtNode | string)[]; m?: number };

/**
 * A CSS animation on one element: keyframes by name, seconds, easing as cubic-bezier control
 * points (null for linear), transform origin, the element's opacity at rest, and `ds`, the factor
 * that turns the design's pathLength-based dash offsets into the path's own units. `once`: it plays
 * a single time and holds its last frame (CSS `both`), rather than looping.
 */
export type ArtMotion = {
  kf: string;
  dur: number;
  delay: number;
  ease: number[] | null;
  ox: number;
  oy: number;
  op: number;
  ds?: number;
  once?: boolean;
};

/** Keyframe tracks: [offset 0..1, value] stops for opacity, stroke-dashoffset, rotate (deg), translate, scale. */
export type Keyframes = Partial<Record<"op" | "dash" | "rot" | "tx" | "ty" | "sx" | "sy", [number, number][]>>;
