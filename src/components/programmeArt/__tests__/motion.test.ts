import { keyframes, programmeArt, type ArtMotion } from "../../../assets/programmeArt";
import { easeInOut, frameAt } from "../motion";

const motion = (kf: string, extra: Partial<ArtMotion> = {}): ArtMotion => ({ kf, dur: 8, delay: 0, ease: "ease-in-out", ox: 0, oy: 0, op: 1, ...extra });
const apply = (m: number[], x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const deg = (m: number[]) => (Math.atan2(m[1], m[0]) * 180) / Math.PI;

test("ease-in-out matches CSS's curve", () => {
  expect(easeInOut(0)).toBe(0);
  expect(easeInOut(0.5)).toBeCloseTo(0.5, 4);
  expect(easeInOut(1)).toBe(1);
  expect(easeInOut(0.25)).toBeCloseTo(0.1291, 3); // cubic-bezier(.42,0,.58,1) at x = .25
});

test("a sway swings -3° to 3° and back, around its origin", () => {
  const sway = motion("nfSway", { ox: 98, oy: 100 });
  expect(deg(frameAt(sway, keyframes.nfSway, 0).matrix!)).toBeCloseTo(-3);
  expect(deg(frameAt(sway, keyframes.nfSway, 4).matrix!)).toBeCloseTo(3);
  expect(deg(frameAt(sway, keyframes.nfSway, 8).matrix!)).toBeCloseTo(-3);
  // The origin stays put.
  const [x, y] = apply(frameAt(sway, keyframes.nfSway, 2).matrix!, 98, 100);
  expect(x).toBeCloseTo(98);
  expect(y).toBeCloseTo(100);
});

test("steam waits out its delay at its own opacity, then rises and fades", () => {
  const steam = motion("nfSteam", { dur: 5, delay: 1.7, op: 0 });
  expect(frameAt(steam, keyframes.nfSteam, 1).opacity).toBe(0);
  const start = frameAt(steam, keyframes.nfSteam, 1.7);
  expect(start.matrix![5]).toBeCloseTo(6);
  expect(frameAt(steam, keyframes.nfSteam, 1.7 + 0.35 * 5).opacity).toBeCloseTo(0.9);
  expect(frameAt(steam, keyframes.nfSteam, 1.7 + 4.99).matrix![5]).toBeLessThan(-19);
});

test("the dashed track flows linearly", () => {
  const spin = motion("nfpSpin", { dur: 14, ease: "linear" });
  expect(frameAt(spin, keyframes.nfpSpin, 7).dash).toBeCloseTo(-60);
  expect(frameAt(spin, keyframes.nfpSpin, 7).matrix).toBeNull();
});

test("at rest (motion off) nothing is moved", () => {
  const f = frameAt(motion("nfpRaiseL", { ox: 161, oy: 40 }), keyframes.nfpRaiseL, -1);
  expect(f.matrix).toEqual([1, 0, -0, 1, 0, 0].map((v, i) => (i === 2 ? expect.closeTo(0) : v)));
});

test("every illustration moves, with keyframes for each of its motions", () => {
  for (const [key, art] of Object.entries(programmeArt)) {
    expect(art.motions.length).toBeGreaterThan(0);
    for (const m of art.motions) expect(keyframes[m.kf]).toBeDefined();
    expect(key).toBeTruthy();
  }
});
