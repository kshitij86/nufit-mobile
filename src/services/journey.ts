import { USERS_BASE_URL } from "../config";
import { adherence14 } from "../data/journey";
import { milestones } from "../data/milestones";
import { Milestone } from "../types";
import { formatCalendarDay } from "../utils/format";
import { ApiError } from "./http";
import { publish, readyResource, Resource, useResource } from "./resource";
import { authGet, authPost } from "./session";

// Programme status and the steady-days streak come from the API. Adherence, reviews and milestones
// are local until the API serves them (docs/api-gaps.md). Measurements are live too: see services/measurements.ts.

export const PROGRAMME_RESOURCE_KEY = "programme";

export type DayState = "full" | "partial" | "missed";

/**
 * none: no paid programme. awaiting_plan: paid, the clinic hasn't published a plan yet.
 * scheduled: published, starts on startDate. completed: past the last day.
 */
export type ProgrammeState = "none" | "awaiting_plan" | "scheduled" | "active" | "completed";

export interface ProgrammeStatus {
  status: ProgrammeState;
  /** The bought programme's id, e.g. "reset360". */
  programmeId: string | null;
  programmeName: string | null;
  /** YYYY-MM-DD. */
  startDate: string | null;
  /** 1 on the start date; 0 until the programme starts. */
  day: number;
  totalDays: number;
  /** Today's weekday, e.g. "Tuesday". */
  weekday: string;
  /** "30 Oct", or null when no review is due before the programme ends. */
  nextReview: string | null;
  coach: string | null;
  /** The programme's general first days, followed until the member's own plan is published; null when none is running. */
  prePlan: { day: number; totalDays: number } | null;
}

const STATES: ProgrammeState[] = ["none", "awaiting_plan", "scheduled", "active", "completed"];
const LOAD_ERROR = "Couldn't load your programme. Please try again.";

type ProgrammeResponse = {
  status?: unknown;
  programme?: { id?: unknown; name?: unknown } | null;
  start_date?: unknown;
  day?: unknown;
  total_days?: unknown;
  next_review_on?: unknown;
  coach?: { name?: unknown } | null;
  pre_plan?: { day?: unknown; total_days?: unknown } | null;
} | null;

const textOrNull = (value: unknown) => (typeof value === "string" && value ? value : null);

export async function fetchProgrammeStatus(now = new Date()): Promise<ProgrammeStatus> {
  const raw = await authGet<ProgrammeResponse>(`${USERS_BASE_URL}/me/programme`, { fallbackError: LOAD_ERROR });
  if (!raw || !STATES.includes(raw.status as ProgrammeState)) throw new ApiError(LOAD_ERROR, 200);
  const nextReview = textOrNull(raw.next_review_on);
  const pre = raw.pre_plan;
  return {
    status: raw.status as ProgrammeState,
    programmeId: textOrNull(raw.programme?.id),
    programmeName: textOrNull(raw.programme?.name),
    startDate: textOrNull(raw.start_date),
    day: typeof raw.day === "number" ? raw.day : 0,
    totalDays: typeof raw.total_days === "number" ? raw.total_days : 0,
    weekday: now.toLocaleDateString("en-IN", { weekday: "long" }),
    nextReview: nextReview ? formatCalendarDay(nextReview) : null,
    coach: textOrNull(raw.coach?.name),
    prePlan: typeof pre?.day === "number" && typeof pre.total_days === "number" ? { day: pre.day, totalDays: pre.total_days } : null,
  };
}

const loadProgrammeStatus = () => fetchProgrammeStatus();

export interface Adherence {
  /** Oldest first. */
  last14: DayState[];
  daysOnPlanThisWeek: number;
}

export interface Review {
  weekLabel: string;
  quote: string;
  author: string;
  reviewedOn: string;
}

export const STREAK_RESOURCE_KEY = "streak";

export interface Streak {
  /** False until the programme starts: the badge stays hidden. */
  active: boolean;
  /** Days the app was opened during the programme. Missed days don't reset it. */
  days: number;
  headline: string;
  body: string;
  /** The last 7 days, oldest first, ending today: whether the app was opened. */
  week: boolean[];
}

type StreakResponse = { active?: unknown; days?: unknown; last_7?: unknown } | null;

const STREAK_ERROR = "Couldn't load your steady days. Please try again.";

function toStreak(raw: StreakResponse): Streak {
  if (!raw || typeof raw.days !== "number" || !Array.isArray(raw.last_7)) throw new ApiError(STREAK_ERROR, 200);
  const days = raw.days;
  return {
    active: raw.active === true,
    days,
    headline: days === 1 ? "Day one of showing up." : `${days} days of showing up.`,
    body: "Not perfect days — steady ones. Every day you open NuFit counts, and a missed day never takes one away.",
    week: raw.last_7.map((opened) => opened === true),
  };
}

const loadStreak = async () =>
  toStreak(await authGet<StreakResponse>(`${USERS_BASE_URL}/me/streak`, { fallbackError: STREAK_ERROR }));

/** Counts today as a steady day (the server ignores repeats and days outside the programme). */
export async function checkInStreak(): Promise<Streak> {
  const streak = toStreak(
    await authPost<StreakResponse>(`${USERS_BASE_URL}/me/streak/check-in`, {}, { fallbackError: STREAK_ERROR })
  );
  publish(STREAK_RESOURCE_KEY, streak);
  return streak;
}

export function useProgrammeStatus(): Resource<ProgrammeStatus> {
  return useResource(PROGRAMME_RESOURCE_KEY, loadProgrammeStatus);
}

export function useAdherence(): Resource<Adherence> {
  return readyResource({ last14: adherence14, daysOnPlanThisWeek: 6 });
}

export function useLatestReview(): Resource<Review> {
  return readyResource({
    weekLabel: "Week 4 review",
    quote:
      "Inches are moving faster than the scale — that is fat loss with muscle retained. Nothing changes in week 5 except the evening snack.",
    author: "Dr. Kanika",
    reviewedOn: "25 Aug",
  });
}

export function useMilestones(): Resource<Milestone[]> {
  return readyResource(milestones);
}

export function useStreak(): Resource<Streak> {
  return useResource(STREAK_RESOURCE_KEY, loadStreak);
}
