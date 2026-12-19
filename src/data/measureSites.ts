import { MeasureSite } from "../types";

// The measurement guide's wording, from the design ("Nufit App": SITES, MZ_ALT and PREP).

export const measureSites: MeasureSite[] = [
  {
    id: "arm",
    art: "arm",
    name: "Arm",
    lower: "right arm",
    cue: "Midpoint between armpit and elbow",
    steps: [
      { title: "Find it", detail: "Let your right arm hang loose. Lay the tape from the armpit crease down to the bend of your elbow and note the halfway point. A small pen dot helps." },
      { title: "Wrap it", detail: "Wrap the tape round the arm at that dot, square to the arm, not slanting up or down." },
      { title: "Read it", detail: "Keep the arm relaxed, muscle not flexed. Read where the tape meets, without squeezing." },
    ],
    avoid: ["Flexing the arm", "Tape slanting", "Switching arms"],
    alt: "Tape wrapped round the right upper arm, halfway between the armpit and the elbow",
  },
  {
    id: "waist",
    art: "waist",
    name: "Waist",
    lower: "waist",
    cue: "Just below the xiphisternum (tip of the breastbone)",
    steps: [
      { title: "Find it", detail: "Run a finger up the middle of your tummy. Where it meets hard bone is the tip of your breastbone." },
      { title: "Wrap it", detail: "Wrap the tape just below that tip, level all the way round. Check the back in a mirror." },
      { title: "Read it", detail: "Breathe normally, let the breath out gently, and read at the end of the out-breath." },
    ],
    avoid: ["Pulling the tummy in", "Holding your breath", "Tape dipping at the back"],
    alt: "Tape wrapped round the body just below the tip of the breastbone, level all the way round",
  },
  {
    id: "tummy",
    art: "tummy",
    name: "Tummy",
    lower: "tummy",
    cue: "At the level of the navel",
    steps: [
      { title: "Find it", detail: "Find the centre of your belly button." },
      { title: "Wrap it", detail: "Wrap the tape so it crosses the middle of the navel, parallel to the floor all the way round." },
      { title: "Read it", detail: "Relax your tummy, breathe out normally and read at the end of the out-breath." },
    ],
    avoid: ["Pulling the tummy in", "Tape riding up at the back"],
    alt: "Tape wrapped round the body through the centre of the navel",
  },
  {
    id: "belowNavel",
    art: "below",
    name: "Below navel",
    lower: "lower tummy",
    cue: "Below the navel — two finger-widths",
    steps: [
      { title: "Find it", detail: "Lay two fingers flat, side by side, just under your belly button." },
      { title: "Wrap it", detail: "Wrap the tape just below your fingers, parallel to the floor all the way round." },
      { title: "Read it", detail: "Relax, breathe out normally and read. Use the same two fingers every fortnight." },
    ],
    avoid: ["A different gap each time", "Tape over a waistband"],
    alt: "Tape wrapped round the body two finger-widths below the navel",
  },
  {
    id: "hip",
    art: "hip",
    name: "Hip",
    lower: "hips",
    cue: "At maximum protrusion of the buttocks",
    steps: [
      { title: "Find it", detail: "Stand side-on to a mirror with feet together. Find where your bottom sticks out the most." },
      { title: "Wrap it", detail: "Wrap the tape round that point, level at the front, sides and back. Thin clothing only." },
      { title: "Read it", detail: "Stand evenly on both feet with your bottom relaxed, then read at the side." },
    ],
    avoid: ["Feet apart", "Tape tilting at the back", "Thick clothing"],
    alt: "Tape wrapped round the hips at the most rounded point of the buttocks, shown from the side in the close-up",
  },
  {
    id: "thigh",
    art: "thigh",
    name: "Thigh",
    lower: "right thigh",
    cue: "Midpoint between groin and knee",
    steps: [
      { title: "Find it", detail: "Lay the tape from the crease at the top of your right thigh down to the top of your kneecap. Halfway is your mark." },
      { title: "Wrap it", detail: "Step the right foot slightly forward with your weight on the left leg, then wrap at the mark, square to the thigh." },
      { title: "Read it", detail: "Keep the thigh relaxed and read where the tape meets, without squeezing." },
    ],
    avoid: ["Tensing the thigh", "Switching legs"],
    alt: "Tape wrapped round the right thigh, halfway between the groin crease and the top of the kneecap",
  },
];

/** The weigh-in after the six sites, in the same shape (written for the app, in the guide's style). */
export const weighIn = {
  name: "Weight",
  lower: "weight",
  cue: "Same scale, same spot, first thing in the morning",
  steps: [
    { title: "Set it up", detail: "Put the scale on a hard, flat floor — tiles or stone, not a rug or carpet. Wait for it to show 0.0 before you step on." },
    { title: "Step on", detail: "Barefoot, after the toilet and before breakfast. Stand still in the middle, weight even on both feet, arms loose." },
    { title: "Read it", detail: "Wait for the number to stop changing and read it to 0.1 kg. Step off, step back on, and read it again." },
  ],
  avoid: ["Rug or carpet", "Shoes or heavy clothes", "After eating or drinking", "Holding on to something"],
  alt: "Standing barefoot and still on a bathroom scale on a hard floor, with a close-up of the display settling on the reading",
};

/** Set-up before the first site. */
export const measurePrep: { title: string; detail: string }[] = [
  { title: "A soft, non-stretch tape", detail: "A tailor’s cloth or fibreglass tape — not a metal tape, string or a stretched old tape." },
  { title: "Your usual bathroom scale", detail: "For the weigh-in at the end. Use the same scale every time — two scales can differ by a kilo." },
  { title: "Morning, before breakfast", detail: "After the toilet, before food or water. Same weekday and time every fortnight." },
  { title: "Bare skin, in front of a mirror", detail: "Measure on skin; one thin layer is fine for the hip. The mirror shows if the tape is level at the back." },
  { title: "Stand tall and relaxed", detail: "Feet together, weight even, arms loose at your sides. Don’t pull your tummy in." },
  { title: "Take two readings", detail: "Read each spot twice. If they are more than ⅜ inch (1 cm) apart, the app asks for a third." },
];
