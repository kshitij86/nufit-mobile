/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories run before imports, so they must require(). */
import React from "react";
import { Alert } from "react-native";
import { render, screen, userEvent } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Login from "../Login";
import { RootStackParamList } from "../../navigation/types";
import { useAuth } from "../../state/Auth";
import { ApiError } from "../../services/http";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../state/Auth", () => ({ useAuth: jest.fn() }));
jest.mock("../Register", () => require("../../test/screenStub").screenStub("Register"));

const Register = require("../Register").default;

const Stack = createNativeStackNavigator<RootStackParamList>();
const nav = createNavigationContainerRef<RootStackParamList>();
const signIn = jest.fn<Promise<void>, [string, string]>();
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function open(params?: RootStackParamList["Login"]) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <NavigationContainer ref={nav}>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: "none" }}>
          <Stack.Screen name="Login" component={Login} initialParams={params} />
          <Stack.Screen name="Register" component={Register} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

async function fillIn(username: string, password: string) {
  const u = user();
  await u.type(screen.getByPlaceholderText("Email or mobile number"), username);
  await u.type(screen.getByPlaceholderText("Your password"), password);
  return u;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  signIn.mockResolvedValue(undefined);
  jest.mocked(useAuth).mockReturnValue({ signIn } as unknown as ReturnType<typeof useAuth>);
});

afterEach(() => {
  jest.useRealTimers();
});

test("asks for a username and password, with only Log in and Create account as buttons", async () => {
  await open();

  expect(screen.getByText("Username")).toBeTruthy();
  expect(screen.getByText("Password")).toBeTruthy();
  expect(screen.getByText("Log in")).toBeTruthy();
  expect(screen.getByText("Create account")).toBeTruthy();
  expect(screen.getByText("Forgot password?")).toBeTruthy();
  expect(screen.queryByText("Send code")).toBeNull();
});

test.each([
  ["an email", " priya@example.com ", "priya@example.com"],
  ["a mobile number", "98765 43210", "98765 43210"],
])("logs in with %s as the username", async (_, typed, sent) => {
  await open();
  const u = await fillIn(typed, "Secret1!");
  await u.press(screen.getByText("Log in"));

  expect(signIn).toHaveBeenCalledWith(sent, "Secret1!");
});

test("Log in does nothing until both fields are filled", async () => {
  await open();
  const u = user();
  await u.type(screen.getByPlaceholderText("Email or mobile number"), "priya@example.com");
  await u.press(screen.getByText("Log in"));

  expect(signIn).not.toHaveBeenCalled();
});

test("shows the server's message when the login fails", async () => {
  signIn.mockRejectedValueOnce(new ApiError("Incorrect username or password.", 401));
  await open();
  const u = await fillIn("priya@example.com", "wrong");
  await u.press(screen.getByText("Log in"));

  expect(await screen.findByText("Incorrect username or password.")).toBeTruthy();
});

test("Forgot password? says to contact the team", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await open();
  await user().press(screen.getByText("Forgot password?"));

  expect(alert).toHaveBeenCalledWith("Forgot your password?", expect.stringContaining("Dr. Kanika's team"));
});

test("Create account opens registration", async () => {
  await open();
  await user().press(screen.getByText("Create account"));

  expect(nav.getCurrentRoute()?.name).toBe("Register");
});

test("the username can be pre-filled, e.g. after creating an account", async () => {
  await open({ username: "priya@example.com" });

  expect(screen.getByDisplayValue("priya@example.com")).toBeTruthy();
});
