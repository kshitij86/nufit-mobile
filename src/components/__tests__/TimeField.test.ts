import { formatTime12h, parseTime12h } from "../TimeField";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

const at = (h: number, m: number) => {
  const d = new Date(2026, 0, 1);
  d.setHours(h, m, 0, 0);
  return d;
};

test("always writes 12-hour time with am or pm", () => {
  expect(formatTime12h(at(8, 30))).toBe("8:30 am");
  expect(formatTime12h(at(0, 5))).toBe("12:05 am");
  expect(formatTime12h(at(12, 0))).toBe("12:00 pm");
  expect(formatTime12h(at(21, 45))).toBe("9:45 pm");
});

test("reads back what it wrote, and older typed times", () => {
  const hm = (t: string) => {
    const d = parseTime12h(t);
    return d && [d.getHours(), d.getMinutes()];
  };
  expect(hm("8:30 am")).toEqual([8, 30]);
  expect(hm("12:05 am")).toEqual([0, 5]);
  expect(hm("12 pm")).toEqual([12, 0]);
  expect(hm("9.45 PM")).toEqual([21, 45]);
  expect(hm("20:15")).toEqual([20, 15]);
  expect(hm("after lunch")).toBeNull();
  expect(hm("13 pm")).toBeNull();
});
