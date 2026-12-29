/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories run before imports, so they must require(). */
import React from "react";
import { render, screen, userEvent } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Consent from "../Consent";
import { RootStackParamList } from "../../navigation/types";
import { signConsent, useQuestionnaire, type Consent as SignedConsent } from "../../services/questionnaire";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../components/AccountButton", () => ({ AccountHeader: () => null }));
jest.mock("../../state/Auth", () => ({ useAuth: () => ({ user: { fullName: "Priya Sharma" } }) }));
jest.mock("../../state/AppState", () => ({ useAppState: () => ({ toast: { show: jest.fn() } }) }));
jest.mock("../../services/questionnaire", () => ({ useQuestionnaire: jest.fn(), signConsent: jest.fn() }));
jest.mock("../Questionnaire", () => require("../../test/screenStub").screenStub("Questionnaire"));

const Questionnaire = require("../Questionnaire").default;
const Stack = createNativeStackNavigator<RootStackParamList>();
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const SIGNED: SignedConsent = {
  name: "Priya Sharma",
  signature: "Priya Sharma",
  photoConsent: "none",
  termsVersion: "2026-11",
  signedAt: "2026-12-01T10:00:00Z",
};

async function open(consent: SignedConsent | null, submittedAt: string | null) {
  jest.mocked(useQuestionnaire).mockReturnValue({ data: { consent, submittedAt } } as unknown as ReturnType<typeof useQuestionnaire>);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: "none" }}>
          <Stack.Screen name="Consent" component={Consent} />
          <Stack.Screen name="Questionnaire" component={Questionnaire} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

test("a signed consent is read-only: no signature box, locked photo choice, no save", async () => {
  await open(SIGNED, "2026-12-02T10:00:00Z");

  expect(screen.queryByPlaceholderText("Your full name")).toBeNull();
  expect(screen.getByText("Signed by")).toBeTruthy();
  expect(screen.getByText("A signed consent can’t be changed. Contact the clinic if something needs correcting.")).toBeTruthy();
  for (const radio of screen.getAllByRole("radio")) expect(radio.props.accessibilityState.disabled).toBe(true);
  expect(screen.queryByText("Save")).toBeNull();
  expect(screen.queryByText("Sign")).toBeNull();

  await user().press(screen.getByText("Yes, my face may show"));
  expect(signConsent).not.toHaveBeenCalled();
});

test("signed before the questionnaire was sent: Continue goes on without signing again", async () => {
  await open(SIGNED, null);

  await user().press(screen.getByText("Continue"));
  expect(signConsent).not.toHaveBeenCalled();
  expect(await screen.findByText("screen:Questionnaire")).toBeTruthy();
});

test("an unsigned consent can still be signed", async () => {
  await open(null, null);
  jest.mocked(signConsent).mockResolvedValue({} as Awaited<ReturnType<typeof signConsent>>);

  const u = user();
  await u.type(screen.getByPlaceholderText("Your full name"), "Priya Sharma");
  await u.press(screen.getByText("Sign & continue"));
  expect(signConsent).toHaveBeenCalledWith("Priya Sharma", "faceHidden");
});
