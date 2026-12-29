import { PLANS_BASE_URL } from "../config";
import { colors } from "../theme/colors";
import type { ProgrammeArtKey } from "../assets/programmeArt";
import { Programme } from "../types";
import { formatInr } from "../utils/format";
import { getJson, UserFacingError } from "./http";
import { Resource, useResource } from "./resource";

export const PROGRAMMES_RESOURCE_KEY = "programmes";

/** The programme the app starts from when none is picked, or the picked one is no longer offered. */
export const DEFAULT_PROGRAMME_ID = "reset360";

const LOAD_ERROR = "Couldn't load the programmes. Please try again.";

type PlanResponse = {
  id?: unknown;
  name?: unknown;
  price?: unknown;
  discount_pct?: unknown;
  category?: unknown;
  weeks?: unknown;
  tint?: unknown;
  cadence?: unknown;
  sessions?: unknown;
  includes?: unknown;
} | null;

/** The admin console's tints, as the app's colours. */
const tints: Record<string, { bg: string; ink: string }> = {
  peach: { bg: colors.blushTint, ink: colors.roseText },
  lilac: { bg: colors.lilac, ink: colors.lilacInk },
  sage: { bg: colors.sage, ink: colors.sageInk },
  mari: { bg: colors.amber, ink: colors.amberInk },
  sky: { bg: colors.sky, ink: colors.skyInk },
  rose: { bg: colors.coral, ink: colors.coralInk },
};

/** "Per trimester" -> "every trimester", "Monthly + labs" -> "every month", and so on. */
export function cadencePhrase(cadence: string): string {
  const text = cadence.toLowerCase();
  if (text.includes("trimester")) return "every trimester";
  if (text.includes("month")) return "every month";
  if (text.includes("fortnight")) return "every fortnight";
  if (text.includes("week")) return "every week";
  return text ? `on a ${text} cadence` : "regularly";
}

function cadenceShort(cadence: string): string {
  const text = cadence.toLowerCase();
  if (text.includes("trimester")) return "Trimester";
  if (text.includes("month")) return "Monthly";
  if (text.includes("fortnight")) return "Fortnightly";
  if (text.includes("week")) return "Weekly";
  return cadence || "Regular";
}

const has = (text: string, ...words: string[]) => words.some((w) => text.includes(w));

/** The illustration `text` (a category, else a name) points to; `name` tells the Kids ones apart. */
function artMatching(text: string, name: string): ProgrammeArtKey | null {
  if (has(text, "kid", "child")) return has(`${text} ${name}`, "sport", "athlet") ? "kidssports" : "kidsgrowth";
  if (has(text, "post-pregnan", "post pregnan", "postpregnan", "postpartum", "postnatal")) return "postpregnancy";
  if (has(text, "pregnan", "trimester", "prenatal", "antenatal")) return "pregnancy";
  if (has(text, "menopaus")) return "perimenopause";
  if (has(text, "geriatric", "senior", "ageing", "aging", "elder")) return "geriatric";
  if (has(text, "posture", "pain")) return "posture";
  if (has(text, "metabolic", "lifestyle", "diabet", "thyroid", "cholesterol")) return "metabolic";
  if (has(text, "weight")) return "reset360";
  return null;
}

/**
 * The illustration for a programme. The clinic types the category freely in the admin console
 * ("Weight management", "Posture & pain", "Kids", ...), so this goes by keywords in the category,
 * then in the name; the two Kids programmes share a category and differ by name. Null when
 * nothing fits.
 */
export function programmeArtFor(category: string, name: string): ProgrammeArtKey | null {
  const n = name.toLowerCase();
  return artMatching(category.toLowerCase(), n) ?? artMatching(n, n);
}

/** A programme from a `GET /plans` entry; null for plain membership plans (no `weeks`) or malformed entries. */
export function toProgramme(raw: PlanResponse): Programme | null {
  if (
    !raw ||
    typeof raw.id !== "string" ||
    typeof raw.name !== "string" ||
    typeof raw.price !== "number" ||
    typeof raw.weeks !== "number"
  ) {
    return null;
  }
  const discount = typeof raw.discount_pct === "number" ? raw.discount_pct : 0;
  // What the member pays before GST, matching what the server charges.
  const price = Math.round(raw.price * (100 - discount)) / 100;
  const category = typeof raw.category === "string" ? raw.category : "";
  const cadence = typeof raw.cadence === "string" ? raw.cadence : "";
  const tint = tints[typeof raw.tint === "string" ? raw.tint : ""] ?? tints.peach;
  const includes = Array.isArray(raw.includes) ? raw.includes.filter((i): i is string => typeof i === "string") : [];
  return {
    id: raw.id,
    name: raw.name,
    category,
    weeks: raw.weeks,
    weeksLabel: `${raw.weeks} weeks`,
    price,
    priceLabel: formatInr(price),
    cadence,
    tintBg: tint.bg,
    tintInk: tint.ink,
    artLabel: (category || raw.name).toUpperCase(),
    art: programmeArtFor(category, raw.name),
    blurb: `Your diet and workout plan is written for you by Dr. Kanika's team and changed ${cadencePhrase(cadence)}.`,
    includes,
    stats: [
      [String(raw.weeks), "weeks"],
      [cadenceShort(cadence), "plan updates"],
      ["1:1", "supervision"],
    ],
  };
}

/** The programmes on sale, in the order the clinic lists them. */
export async function fetchProgrammes(): Promise<Programme[]> {
  const body = await getJson<unknown>(PLANS_BASE_URL, { fallbackError: LOAD_ERROR });
  if (!Array.isArray(body)) throw new UserFacingError(LOAD_ERROR);
  return body.map((p) => toProgramme(p as PlanResponse)).filter((p): p is Programme => p !== null);
}

/** Always loaded from the API: there is no local copy of the programmes. */
export function useProgrammes(): Resource<Programme[]> {
  return useResource(PROGRAMMES_RESOURCE_KEY, fetchProgrammes);
}

/** The programme with this id, else the default one, else the first; undefined while there are none. */
export function findProgramme(programmes: Programme[] | undefined, id: string | null | undefined): Programme | undefined {
  if (!programmes?.length) return undefined;
  return (
    programmes.find((p) => p.id === id) ?? programmes.find((p) => p.id === DEFAULT_PROGRAMME_ID) ?? programmes[0]
  );
}
