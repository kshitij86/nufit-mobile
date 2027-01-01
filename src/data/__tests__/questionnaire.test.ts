import { Ctx, missingFields, steps, visibleFields, visibleSteps, withoutInapplicable } from "../questionnaire";
import { emptyAnswers, QuestionnaireAnswers } from "../../services/questionnaire";

const ctx = (a: Partial<QuestionnaireAnswers>, age: number | null = 34): Ctx => ({
  a: { ...emptyAnswers(), ...a },
  firstName: "Priya",
  age,
});
const keys = (c: Ctx, askSex = false) => visibleSteps(c, askSex).map((s) => s.key);
const options = (c: Ctx, stepKey: string, field: string) => {
  const f = steps.find((s) => s.key === stepKey)!.fields.find((x) => x.field === field)!;
  return f.type === "choice" ? f.options.filter((o) => !o.when || o.when(c)).map((o) => o.id) : [];
};

test("sex is asked only when registration didn't say", () => {
  expect(keys(ctx({ sex: "male" }), false)).not.toContain("sex");
  expect(keys(ctx({}), true)[0]).toBe("sex");
});

test("men never see women's health questions or women-only goals", () => {
  const male = ctx({ sex: "male", programNeed: "weight_loss" });
  expect(keys(male).filter((k) => ["pregnant", "pregnancy", "pregnancyCare", "cycle", "children"].includes(k))).toEqual([]);
  expect(options(male, "need", "programNeed")).not.toContain("pregnancy");
  expect(options(male, "need", "programNeed")).not.toContain("pcod");
  expect(options(male, "medical", "medicalConditions")).not.toContain("pcod");
});

test("pregnancy details replace period questions for a pregnant woman", () => {
  const pregnant = keys(ctx({ sex: "female", currentlyPregnant: true }));
  expect(pregnant).toEqual(expect.arrayContaining(["pregnancy", "pregnancyCare"]));
  expect(pregnant).not.toContain("cycle");
  const notPregnant = keys(ctx({ sex: "female", currentlyPregnant: false }));
  expect(notPregnant).toContain("cycle");
  expect(notPregnant).not.toContain("pregnancy");
});

const PREGNANCY_STEPS = ["pregnant", "pregnancy", "pregnancyCare", "children"];

test.each([12, 17, 51, 70])("a girl or older woman of %i is never asked about pregnancy", (age) => {
  const c = ctx({ sex: "female", currentlyPregnant: true }, age);
  expect(keys(c).filter((k) => PREGNANCY_STEPS.includes(k))).toEqual([]);
  expect(keys(c)).toContain("cycle");
  expect(options(c, "need", "programNeed")).not.toContain("pregnancy");
  expect(options(c, "need", "programNeed")).not.toContain("post_pregnancy");
});

test.each([18, 50, null])("a woman of %s is asked about pregnancy, unless the programme is for her child", (age) => {
  expect(keys(ctx({ sex: "female" }, age))).toEqual(expect.arrayContaining(["pregnant", "children"]));
  expect(keys(ctx({ sex: "female", programNeed: "child" }, age)).filter((k) => PREGNANCY_STEPS.includes(k))).toEqual([]);
});

test("saved answers that can't apply are cleared", () => {
  const saved: Partial<QuestionnaireAnswers> = {
    programNeed: "pregnancy", currentlyPregnant: true, cycleRegularity: "regular", childrenCount: 2, medicalConditions: ["pcod", "asthma"],
  };
  expect(withoutInapplicable(ctx({ ...saved, sex: "male" }))).toMatchObject({
    programNeed: null, currentlyPregnant: null, cycleRegularity: null, childrenCount: null, medicalConditions: ["asthma"],
  });
  // Her childbirth history still holds.
  expect(withoutInapplicable(ctx({ ...saved, sex: "female" }, 65))).toMatchObject({ programNeed: null, currentlyPregnant: null, childrenCount: 2 });
  const applies = ctx({ ...saved, sex: "female" });
  expect(withoutInapplicable(applies)).toEqual(applies.a);
  const unknown = ctx({ ...saved, sex: null });
  expect(withoutInapplicable(unknown)).toEqual(unknown.a);
});

test("menopause is only offered from 35", () => {
  expect(options(ctx({ sex: "female" }, 28), "cycle", "cycleRegularity")).not.toContain("menopause");
  expect(options(ctx({ sex: "female" }, 50), "cycle", "cycleRegularity")).toContain("menopause");
});

test("minors skip habits and pregnancy questions", () => {
  const teen = keys(ctx({ sex: "female", programNeed: "child" }, 14));
  expect(teen).not.toContain("addictions");
  expect(teen).not.toContain("pregnant");
  expect(teen).toContain("cycle");
});

test("the weight story is only for weight-management goals", () => {
  expect(keys(ctx({ sex: "female", programNeed: "post_pregnancy" }))).toContain("weightWhy");
  expect(keys(ctx({ sex: "female", programNeed: "pcod" }))).not.toContain("weightWhy");
  expect(keys(ctx({ sex: "female", programNeed: "pregnancy" }))).not.toContain("weightPast");
});

test("follow-ups appear only after the answer that calls for them", () => {
  expect(keys(ctx({ sex: "male" }))).not.toContain("alcohol");
  expect(keys(ctx({ sex: "male", addictions: ["alcohol"] }))).toContain("alcohol");
  expect(keys(ctx({ sex: "male", exercises: false }))).not.toContain("exerciseKind");

  const surgery = steps.find((s) => s.key === "surgery")!;
  expect(visibleFields(surgery, ctx({ hadSurgery: false })).map((f) => f.field)).toEqual(["hadSurgery"]);
  expect(visibleFields(surgery, ctx({ hadSurgery: true })).map((f) => f.field)).toContain("surgeryProcedure");
});

test("every question that applies must be answered; nothing can be skipped", () => {
  const none = { photos: [], reports: [] };
  const step = (key: string) => steps.find((s) => s.key === key)!;
  const missing = (key: string, a: Partial<QuestionnaireAnswers>, uploads = none) => missingFields(step(key), ctx(a), uploads).map((f) => f.field);

  expect(missing("allergies", {})).toEqual(["foodAllergies", "supplementAllergies"]);
  expect(missing("allergies", { foodAllergies: "None", supplementAllergies: "Not applicable" })).toEqual([]);
  expect(missing("allergies", { foodAllergies: "   ", supplementAllergies: "None" })).toEqual(["foodAllergies"]);

  // Someone who exercises can't exercise 0 days a week, even after stepping back down to 0.
  const moves = { exercises: true, exerciseMinutesPerDay: "30 min" };
  expect(missing("exerciseHowMuch", { ...moves, exerciseDaysPerWeek: null })).toEqual(["exerciseDaysPerWeek"]);
  expect(missing("exerciseHowMuch", { ...moves, exerciseDaysPerWeek: 0 })).toEqual(["exerciseDaysPerWeek"]);
  expect(missing("exerciseHowMuch", { ...moves, exerciseDaysPerWeek: 1 })).toEqual([]);

  // Every row of a yes/no grid needs its answer.
  expect(missing("equipment", { familiarWith: { medicineBall: true, resistanceBands: false } })).toEqual(["familiarWith"]);
  expect(missing("equipment", { familiarWith: { medicineBall: true, resistanceBands: false, balanceBall: false } })).toEqual([]);

  // Reports: an upload, or "Not applicable".
  expect(missing("investigations", {})).toEqual(["reports"]);
  expect(missing("investigations", { noReports: true })).toEqual([]);
  expect(missing("investigations", {}, { photos: [], reports: [{}] })).toEqual([]);

  // Both photos.
  expect(missing("photos", {}, { photos: [{ view: "front" }], reports: [] })).toEqual(["photos"]);
  expect(missing("photos", {}, { photos: [{ view: "front" }, { view: "side" }], reports: [] })).toEqual([]);

  // Follow-ups count only once they apply.
  expect(missing("surgery", { hadSurgery: false })).toEqual([]);
  expect(missing("surgery", { hadSurgery: true })).toEqual(["surgeryProcedure", "surgeryWhen"]);
});

test("some fields offer Not applicable as an answer", () => {
  const quick = (key: string, field: string) => {
    const f = steps.find((s) => s.key === key)!.fields.find((x) => x.field === field)!;
    return f.type === "text" ? f.quick ?? [] : [];
  };
  expect(quick("allergies", "supplementAllergies")).toContain("Not applicable");
  expect(quick("medical", "medicalHistory")).toContain("Not applicable");
  expect(quick("lifestyle", "profession")).toContain("Not applicable");
});
