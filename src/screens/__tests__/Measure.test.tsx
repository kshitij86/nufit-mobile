/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories run before imports, so they must require(). */
import React from "react";
import { render, screen, userEvent } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Measure from "../Measure";
import { RootStackParamList } from "../../navigation/types";
import { saveMeasurement } from "../../services/measurements";
import { useQuestionnaire } from "../../services/questionnaire";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../state/AppState", () => ({ useAppState: () => ({ data: { gender: null } }) }));
let mockGender: string | null = null;
jest.mock("../../state/Auth", () => ({ useAuth: () => ({ user: { gender: mockGender } }) }));
jest.mock("../../services/questionnaire", () => ({ useQuestionnaire: jest.fn(), isWeightManagement: () => true }));
jest.mock("../../services/measurements", () => ({
  ...jest.requireActual("../../services/measurements"),
  useMeasurements: () => ({ data: [] }),
  saveMeasurement: jest.fn(),
}));
jest.mock("../MeasureDone", () => require("../../test/screenStub").screenStub("MeasureDone"));

const MeasureDone = require("../MeasureDone").default;
const Stack = createNativeStackNavigator<RootStackParamList>();
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function open(sex: "female" | "male" | null) {
  jest.mocked(useQuestionnaire).mockReturnValue({ data: { answers: { sex } } } as unknown as ReturnType<typeof useQuestionnaire>);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: "none" }}>
          <Stack.Screen name="Measure" component={Measure} />
          <Stack.Screen name="MeasureDone" component={MeasureDone} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const user = userEvent.setup();
const next = () => screen.getByText(/^(Next site|Next: weight|Save baseline)$/);

async function read(...values: string[]) {
  for (const [i, v] of values.entries()) await user.type(screen.getByLabelText(`reading ${i + 1} in inches`), v);
}

async function weigh(...values: string[]) {
  for (const [i, v] of values.entries()) await user.type(screen.getByLabelText(`reading ${i + 1} in kilograms`), v);
}

async function measureAllSites() {
  await user.press(screen.getByText("I’m ready — start measuring"));
  for (const value of ["11", "30", "34", "36", "38", "21"]) {
    await read(value, value);
    await user.press(next());
  }
}

const SITES = { arm: 11, waist: 30, tummy: 34, belowNavel: 36, hip: 38, thigh: 21 };

beforeEach(() => {
  mockGender = null;
  jest.mocked(saveMeasurement).mockReset();
});

test.each([
  ["male", "female", "male"],
  ["female", null, "female"],
  ["prefer_not_to_say", "male", "male"],
  [null, "male", "male"],
] as const)("registered %s, questionnaire %s: the guide shows the %s figure without asking", async (gender, sex, figure) => {
  mockGender = gender;
  await open(sex);
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.getByText("Two minutes of set-up makes every number count.")).toBeTruthy();
  expect(screen.getByTestId("measure-tension")).toBeTruthy();
  await user.press(screen.getByText("I’m ready — start measuring"));
  expect(screen.getByTestId(`measure-figure-${figure}-arm`)).toBeTruthy();
});

test("two readings that disagree ask for a third; the closest two are saved for each site", async () => {
  jest.mocked(saveMeasurement).mockResolvedValue({} as Awaited<ReturnType<typeof saveMeasurement>>);
  await open("male");
  await user.press(screen.getByText("I’m ready — start measuring"));

  expect(screen.getByTestId("measure-figure-male-arm")).toBeTruthy();
  expect(screen.getByText("1 of 7")).toBeTruthy();
  expect(next()).toBeDisabled();
  await read("11", "12");
  expect(screen.getByText(/1.0 in apart — more than ⅜ in/)).toBeTruthy();
  expect(next()).toBeDisabled();
  await user.type(screen.getByLabelText("reading 3 in inches"), "11.25");
  expect(screen.getByText("11.1 in — the average of your two closest readings")).toBeTruthy();
  await user.press(next());

  for (const [site, value] of [["waist", "30"], ["tummy", "34"], ["below", "36"], ["hip", "38"], ["thigh", "21"]]) {
    expect(screen.getByTestId(`measure-figure-male-${site}`)).toBeTruthy();
    await read(value, value);
    await user.press(next());
  }

  expect(screen.getByText("7 of 7")).toBeTruthy();
  await weigh("78.4", "78.6");
  await user.press(next());

  expect(saveMeasurement).toHaveBeenCalledWith({ arm: 11.1, waist: 30, tummy: 34, belowNavel: 36, hip: 38, thigh: 21 }, 78.5);
  expect(await screen.findByText("screen:MeasureDone")).toBeTruthy();
});

test("a reading takes at most 3 digits before the point and 2 after", async () => {
  await open("female");
  await user.press(screen.getByText("I’m ready — start measuring"));
  const field = screen.getByLabelText("reading 1 in inches");
  await user.type(field, "1234");
  expect(field.props.value).toBe("123");
  await user.clear(field);
  await user.type(field, "66.888888");
  expect(field.props.value).toBe("66.88");
});

test("the weigh-in comes last, with the scale figure and where to put the scale", async () => {
  await open("male");
  await measureAllSites();
  expect(screen.getByTestId("measure-figure-male-weight")).toBeTruthy();
  expect(screen.getByTestId("measure-floor")).toBeTruthy();
  expect(next()).toBeDisabled();
  await weigh("78.2", "78.8");
  expect(screen.getByText(/0.6 kg apart — more than 0.2 kg/)).toBeTruthy();
  await user.type(screen.getByLabelText("reading 3 in kilograms"), "78.7");
  expect(screen.getByText("78.8 kg — the average of your two closest weigh-ins")).toBeTruthy();
});

test("without a scale, the measurements save with no weight", async () => {
  jest.mocked(saveMeasurement).mockResolvedValue({} as Awaited<ReturnType<typeof saveMeasurement>>);
  await open("female");
  await measureAllSites();
  await user.press(screen.getByText("No scale to hand? Save without weight"));
  expect(saveMeasurement).toHaveBeenCalledWith(SITES, undefined);
  expect(await screen.findByText("screen:MeasureDone")).toBeTruthy();
});
