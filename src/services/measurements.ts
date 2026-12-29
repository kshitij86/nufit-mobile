import { USERS_BASE_URL } from "../config";
import { MeasureSiteId } from "../types";
import { ApiError } from "./http";
import { invalidate, Resource, useResource } from "./resource";
import { authGet, authPost } from "./session";

const MEASUREMENTS_URL = `${USERS_BASE_URL}/me/measurements`;
const RESOURCE_KEY = "measurements";

export type SiteValues = Record<MeasureSiteId, number>;

export interface Measurement {
  id: string;
  /** ISO timestamp set by the server. */
  createdOn: string;
  /** Circumferences in inches. */
  sites: SiteValues;
  weightKg: number | null;
}

// App site id → API field.
const apiField: Record<MeasureSiteId, string> = {
  arm: "arm",
  waist: "waist",
  tummy: "tummy",
  belowNavel: "below_navel",
  hip: "hip",
  thigh: "thigh",
};
const siteIds = Object.keys(apiField) as MeasureSiteId[];

// Mirrors the API's bounds: each circumference is in inches, strictly between 0 and 120.
export const SITE_MIN_INCHES = 0;
export const SITE_MAX_INCHES = 120;

/** Why a typed value can't be saved, or null if it can. */
export function siteValueError(text: string): string | null {
  const value = Number(text.trim().replace(",", "."));
  if (!text.trim() || Number.isNaN(value)) return "Enter a number, like 31.5";
  if (value <= SITE_MIN_INCHES || value >= SITE_MAX_INCHES) {
    return `Enter a measurement between ${SITE_MIN_INCHES} and ${SITE_MAX_INCHES} inches`;
  }
  return null;
}

// The API's bounds for weight: kilograms, strictly between 0 and 400.
export const WEIGHT_MAX_KG = 400;

/** Why a typed weight can't be saved, or null if it can. */
export function weightValueError(text: string): string | null {
  const value = Number(text.trim().replace(",", "."));
  if (!text.trim() || Number.isNaN(value)) return "Enter a number, like 64.2";
  if (value <= 0 || value >= WEIGHT_MAX_KG) return `Enter a weight between 0 and ${WEIGHT_MAX_KG} kg`;
  return null;
}

/** The server's 422 message for the weight, if any. */
export function weightErrorOf(e: unknown): string | undefined {
  return e instanceof ApiError ? e.fieldErrors.weight_kg || undefined : undefined;
}

export function parseSiteValue(text: string): number {
  return Number(text.trim().replace(",", "."));
}

/** How far apart two readings of a site can be and still agree: ⅜ inch (1 cm), rounded up. */
export const READINGS_AGREE_WITHIN = 0.4;
/** How far apart two weigh-ins can be and still agree, in kg. */
export const WEIGHINS_AGREE_WITHIN = 0.2;

export interface SiteReading {
  /** The value to save: the average of the two closest readings, to 0.1, once they agree. */
  value: number | null;
  /** How far apart the two closest readings are, once there are two. */
  gap: number | null;
  /** Two readings that don't agree, and no third yet: the guide asks for one. */
  needsThird: boolean;
}

/**
 * The guide's rule: read twice; if the two are further apart than `within`, read a third time and
 * keep the two closest. Blank readings, and ones `error` rejects, don't count.
 */
export function agreedReading(readings: string[], within: number, error: (text: string) => string | null): SiteReading {
  const values = readings
    .filter((r) => r.trim() && error(r) === null)
    .map(parseSiteValue)
    .sort((a, b) => a - b);
  if (values.length < 2) return { value: null, gap: null, needsThird: false };
  let best = 1;
  for (let i = 2; i < values.length; i++) {
    if (values[i] - values[i - 1] < values[best] - values[best - 1]) best = i;
  }
  const gap = values[best] - values[best - 1];
  const agree = gap <= within + 1e-9;
  return {
    value: agree ? Math.round(((values[best] + values[best - 1]) / 2) * 10) / 10 : null,
    gap,
    needsThird: !agree && values.length === 2,
  };
}

/** A tape measurement: two readings within ⅜ in, or the closest two of three. */
export function siteReading(readings: string[]): SiteReading {
  return agreedReading(readings, READINGS_AGREE_WITHIN, siteValueError);
}

/** A weigh-in: two within 0.2 kg (step off and on again), or the closest two of three. */
export function weightReading(readings: string[]): SiteReading {
  return agreedReading(readings, WEIGHINS_AGREE_WITHIN, weightValueError);
}

/** The server's 422 messages, keyed by the app's site ids. */
export function siteErrorsOf(e: unknown): Partial<Record<MeasureSiteId, string>> {
  if (!(e instanceof ApiError)) return {};
  const errors: Partial<Record<MeasureSiteId, string>> = {};
  for (const id of siteIds) {
    const message = e.fieldErrors[apiField[id]];
    if (message) errors[id] = message;
  }
  return errors;
}

type MeasurementResponse = Record<string, unknown> | null;

function toMeasurement(raw: MeasurementResponse): Measurement | null {
  if (!raw || typeof raw.id !== "string" || typeof raw.created_on !== "string") return null;
  const sites = {} as SiteValues;
  for (const id of siteIds) {
    const value = raw[apiField[id]];
    if (typeof value !== "number") return null;
    sites[id] = value;
  }
  const weightKg = typeof raw.weight_kg === "number" ? raw.weight_kg : null;
  return { id: raw.id, createdOn: raw.created_on, sites, weightKg };
}

/** The member's measurements, newest first. */
export async function listMeasurements(): Promise<Measurement[]> {
  const raw = await authGet<MeasurementResponse[] | null>(MEASUREMENTS_URL, {
    fallbackError: "Couldn't load your measurements. Please try again.",
  });
  if (!Array.isArray(raw)) throw new ApiError("Couldn't load your measurements. Please try again.", 200);
  return raw
    .map(toMeasurement)
    .filter((m): m is Measurement => m !== null)
    .sort((a, b) => Date.parse(b.createdOn) - Date.parse(a.createdOn));
}

/** Saves a new entry. Rejects with an ApiError whose fieldErrors siteErrorsOf can map on a 422. */
export async function saveMeasurement(sites: SiteValues, weightKg?: number): Promise<Measurement> {
  const body: Record<string, number> = {};
  for (const id of siteIds) body[apiField[id]] = sites[id];
  if (weightKg !== undefined) body.weight_kg = weightKg;

  const raw = await authPost<MeasurementResponse>(MEASUREMENTS_URL, body, {
    fallbackError: "Couldn't save your measurements. Please try again.",
  });
  const saved = toMeasurement(raw);
  if (!saved) throw new ApiError("Couldn't save your measurements. Please try again.", 200);
  invalidate(RESOURCE_KEY);
  return saved;
}

export function useMeasurements(): Resource<Measurement[]> {
  return useResource(RESOURCE_KEY, listMeasurements);
}
