import type { ArtMotion, Keyframes } from "./types";

// Replays the design's CSS keyframe animations: the same stops, durations, delays and easing,
// as the values react-native-svg takes. Worklets, so they run on the UI thread each frame.

/** A CSS cubic-bezier(x1, y1, x2, y2) timing function at progress `x`. */
export function bezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  "worklet";
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  // x(t) = 3(1-t)²t·x1 + 3(1-t)t²·x2 + t³ rises with t; find t by bisection, then y(t).
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 24; i++) {
    const u = 1 - t;
    const xt = 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t;
    if (Math.abs(xt - x) < 1e-5) break;
    if (xt < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  const u = 1 - t;
  return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t;
}

/** CSS `ease-in-out`: cubic-bezier(.42, 0, .58, 1). */
export function easeInOut(x: number): number {
  "worklet";
  return bezier(0.42, 0, 0.58, 1, x);
}

/** A track's value at `p` (0..1 through the cycle); easing applies within each pair of stops, as in CSS. */
export function trackAt(stops: [number, number][], p: number, ease: number[] | null): number {
  "worklet";
  for (let i = 1; i < stops.length; i++) {
    const [at, value] = stops[i];
    if (p <= at) {
      const [from, start] = stops[i - 1];
      const span = at - from;
      const local = span > 0 ? (p - from) / span : 1;
      const eased = ease ? bezier(ease[0], ease[1], ease[2], ease[3], local) : local;
      return start + (value - start) * eased;
    }
  }
  return stops[stops.length - 1][1];
}

export type Frame = { matrix: number[] | null; opacity: number | null; dash: number | null };

/**
 * What `motion` looks like `seconds` in. Before its delay (and with motion off, `seconds` < 0) the
 * element is at rest: no transform, its own opacity, no dash offset. Dash offsets are in the path's
 * own units.
 */
export function frameAt(motion: ArtMotion, kf: Keyframes, seconds: number): Frame {
  "worklet";
  const t = seconds - motion.delay;
  const moving = t >= 0;
  const p = !moving ? 0 : motion.once ? Math.min(t / motion.dur, 1) : (t % motion.dur) / motion.dur;
  const at = (track: [number, number][] | undefined, rest: number) => (track && moving ? trackAt(track, p, motion.ease) : rest);

  const transforms = kf.rot || kf.tx || kf.ty || kf.sx || kf.sy;
  let matrix: number[] | null = null;
  if (transforms) {
    const rad = (at(kf.rot, 0) * Math.PI) / 180;
    const sx = at(kf.sx, 1);
    const sy = at(kf.sy, 1);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const a = cos * sx;
    const b = sin * sx;
    const c = -sin * sy;
    const d = cos * sy;
    // Around the transform origin: translate(o) · transform · translate(-o).
    const { ox, oy } = motion;
    matrix = [a, b, c, d, ox + at(kf.tx, 0) - (a * ox + c * oy), oy + at(kf.ty, 0) - (b * ox + d * oy)];
  }
  return {
    matrix,
    opacity: kf.op ? at(kf.op, motion.op) : null,
    dash: kf.dash ? at(kf.dash, 0) * (motion.ds ?? 1) : null,
  };
}
