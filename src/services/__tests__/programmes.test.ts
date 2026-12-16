import { API_HOST } from "../../config";
import { fetchProgrammes, findProgramme, programmeArtFor, toProgramme } from "../programmes";
import { jsonResponse, mockFetch, requestOf } from "../../test/fetchMock";

const plan = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  name: `Programme ${id}`,
  price: 20000,
  is_active: true,
  discount_pct: 0,
  description: "Kids · 12 weeks",
  category: "Kids",
  weeks: 12,
  tint: "sage",
  cadence: "Monthly",
  sessions: "3 / week",
  includes: ["One", "Two"],
  ...overrides,
});

describe("fetchProgrammes", () => {
  it("loads the programmes from GET /plans, skipping plain membership plans", async () => {
    const fetch = mockFetch();
    fetch.mockResolvedValueOnce(jsonResponse(200, [plan("reset360"), plan("gold", { weeks: null }), plan("kids-growth")]));

    const programmes = await fetchProgrammes();

    expect(requestOf(fetch, 0).url).toBe(`${API_HOST}/api/v1/plans`);
    expect(programmes.map((p) => p.id)).toEqual(["reset360", "kids-growth"]);
  });
});

describe("toProgramme", () => {
  it("builds the labels, stats and blurb from the programme fields", () => {
    const p = toProgramme(plan("trimester-based-pregnancy", { cadence: "Per trimester", weeks: 40 }))!;
    expect(p.weeksLabel).toBe("40 weeks");
    expect(p.stats[0]).toEqual(["40", "weeks"]);
    expect(p.stats[1]).toEqual(["Trimester", "plan updates"]);
    expect(p.blurb).toContain("every trimester");
    expect(p.includes).toEqual(["One", "Two"]);
  });

  it("charges the discounted price", () => {
    expect(toProgramme(plan("x", { price: 20000, discount_pct: 10 }))!.price).toBe(18000);
  });
});

describe("findProgramme", () => {
  const list = [toProgramme(plan("kids-growth"))!, toProgramme(plan("reset360"))!];

  it("finds by id, else falls back to Reset 360, else the first", () => {
    expect(findProgramme(list, "kids-growth")!.id).toBe("kids-growth");
    expect(findProgramme(list, "pcos")!.id).toBe("reset360");
    expect(findProgramme([list[0]], "pcos")!.id).toBe("kids-growth");
    expect(findProgramme(undefined, "reset360")).toBeUndefined();
  });
});

describe("programmeArtFor", () => {
  // The programmes and categories as the clinic has them in the admin console.
  test.each([
    ["Weight management", "Reset 360", "reset360"],
    ["Posture & pain", "Posture & Pain Relief", "posture"],
    ["Pregnancy", "Trimester-based Pregnancy", "pregnancy"],
    ["Post-pregnancy", "Post-pregnancy Body Reshaping", "postpregnancy"],
    ["Peri-menopause", "Peri-menopausal Weight & Hormone", "perimenopause"],
    ["Geriatric", "Geriatric Weight, Strength & Mobility", "geriatric"],
    ["Lifestyle & metabolic", "Lifestyle for Metabolic Health", "metabolic"],
    ["Kids", "Kids Growth", "kidsgrowth"],
    ["Kids", "Kids Sports & Athletics", "kidssports"],
  ])("%s · %s → %s", (category, name, art) => {
    expect(programmeArtFor(category, name)).toBe(art);
  });

  test("falls back to the name, and to none", () => {
    expect(programmeArtFor("", "Postpartum Reset")).toBe("postpregnancy");
    expect(programmeArtFor("Digestive health", "Gut Reset")).toBeNull();
  });
});
