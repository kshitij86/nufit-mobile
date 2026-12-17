import type { ProgrammeArtKey } from "../assets/programmeArt";
import type { MeasureArtSite } from "../assets/measureArt";
/** A programme id, as the API's `GET /plans` returns it. */
export type ProgrammeId = string;

/** A programme on sale, built from the API by `services/programmes.ts`. */
export interface Programme {
  id: ProgrammeId;
  name: string;
  category: string;
  weeks: number;
  weeksLabel: string;
  priceLabel: string;
  /** Rupees before GST, after any discount. */
  price: number;
  /** How often the plan changes, e.g. "Fortnightly". */
  cadence: string;
  tintBg: string;
  tintInk: string;
  artLabel: string;
  /** The illustration for its category, or null when none fits. */
  art: ProgrammeArtKey | null;
  blurb: string;
  includes: string[];
  stats: [string, string][];
}

export type MeasureSiteId =
  | "arm"
  | "waist"
  | "tummy"
  | "belowNavel"
  | "hip"
  | "thigh";

export interface MeasureSite {
  id: MeasureSiteId;
  /** Which of the guide's figures shows it. */
  art: MeasureArtSite;
  name: string;
  /** As it reads mid-sentence: "Measure your right arm". */
  lower: string;
  /** Where the tape goes, in a line. */
  cue: string;
  steps: { title: string; detail: string }[];
  /** Common mistakes. */
  avoid: string[];
  /** The figure, described for screen readers. */
  alt: string;
}

/** One language's file: a voiced version of a clip, or WebVTT subtitles. */
export interface MediaLink {
  language: string;
  url: string;
}

/** An exercise's clip. Links are signed and expire after about an hour. */
export interface StepVideo {
  url: string;
  thumbnailUrl: string | null;
  durationSec: number;
  /** The language spoken in `url`. */
  language: string;
  /** Every voiced version, `url`'s first. Switching audio swaps the whole file. */
  audioVersions: MediaLink[];
  subtitles: MediaLink[];
}

export interface SessionStep {
  name: string;
  cue: string;
  seconds: number;
  /** Set on exercise steps (not rest), from the plan. */
  exerciseCode?: string;
  /** Only when the exercise has a clip. */
  video?: StepVideo;
}

export interface Session {
  /** The date it's scheduled on (YYYY-MM-DD), or "breath" for the local wind-down session. */
  id: string;
  name: string;
  kind: string;
  minutes: number;
  kit: string;
  tint: string;
  ink: string;
  ring: string;
  state: string;
  steps: SessionStep[];
}

export type MealSlot = "Breakfast" | "Lunch" | "Snack" | "Dinner";

export interface Recipe {
  id: string;
  name: string;
  slot: MealSlot;
  kcal: number;
  protein: number;
  minutes: number;
  tint: string;
  ink: string;
  ingredients: [string, string][];
  method: string[];
}

export interface QuizOption {
  label: string;
  goal?: string;
}

export interface QuizQuestion {
  id: string;
  q: string;
  help: string;
  opts: string[];
  multi: boolean;
}

export type MoodId = "energised" | "steady" | "flat" | "drained" | "unwell";

export interface MoodOption {
  id: MoodId;
  label: string;
  sub: string;
  dot: string;
  bg: string;
  note: string;
}

export interface Milestone {
  title: string;
  detail: string;
  date: string;
  reached: boolean;
}

export type TimelineBand = "Morning" | "Afternoon" | "Evening" | "Night";

export interface TimelineItem {
  id: string;
  band: TimelineBand;
  time: string;
  title: string;
  subtitle: string;
  macro?: string;
  /** The clinic's note on this meal slot. */
  note?: string;
  isSession?: boolean;
  sessionId?: string;
}
