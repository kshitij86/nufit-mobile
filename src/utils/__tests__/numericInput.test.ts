import { decimalInput, measurementInput, wholeNumberInput } from "../numericInput";

test("decimalInput keeps only a decimal number", () => {
  expect(decimalInput("31.5")).toBe("31.5");
  expect(decimalInput("31,5")).toBe("31.5");
  expect(decimalInput("abc")).toBe("");
  expect(decimalInput("3a1.b5")).toBe("31.5");
  expect(decimalInput("31.5 in")).toBe("31.5");
  expect(decimalInput("1.2.3")).toBe("1.23");
  expect(decimalInput("-4e2")).toBe("42");
  expect(decimalInput(".")).toBe(".");
});

test("wholeNumberInput keeps only digits", () => {
  expect(wholeNumberInput("32")).toBe("32");
  expect(wholeNumberInput("32 yrs")).toBe("32");
  expect(wholeNumberInput("3.5")).toBe("35");
  expect(wholeNumberInput("abc")).toBe("");
});

test("measurementInput stops at 3 digits before the point and 2 after", () => {
  expect(measurementInput("123.45")).toBe("123.45");
  expect(measurementInput("1234")).toBe("123");
  expect(measurementInput("333333333")).toBe("333");
  expect(measurementInput("66.888888")).toBe("66.88");
  expect(measurementInput("123.456")).toBe("123.45");
  expect(measurementInput("31,5 in")).toBe("31.5");
  expect(measurementInput("31.")).toBe("31.");
  expect(measurementInput(".5")).toBe(".5");
});
