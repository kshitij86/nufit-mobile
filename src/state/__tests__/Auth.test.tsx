import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { AuthProvider, useAuth } from "../Auth";
import { loadSession, logIn, logInWithOtp, logOut } from "../../services/session";
import { fetchCurrentUser } from "../../services/user";
import { ApiError } from "../../services/http";

jest.mock("../../services/session", () => ({
  loadSession: jest.fn(),
  logIn: jest.fn(),
  logInWithOtp: jest.fn(),
  logOut: jest.fn(),
  onSessionExpired: jest.fn(() => () => {}),
  register: jest.fn(),
}));
jest.mock("../../services/user", () => ({ fetchCurrentUser: jest.fn() }));
jest.mock("../../services/devices", () => ({ unregisterDevice: jest.fn() }));

const STAFF = "This is a clinic team account. Sign in to the admin console instead of the app.";
const member = { firstName: "Priya" } as Awaited<ReturnType<typeof fetchCurrentUser>>;
const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;

async function signedOut() {
  jest.mocked(loadSession).mockResolvedValue(false);
  const hook = await renderHook(() => useAuth(), { wrapper });
  await waitFor(() => expect(hook.result.current.status).toBe("signedOut"));
  return hook;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(logIn).mockResolvedValue(undefined);
  jest.mocked(logInWithOtp).mockResolvedValue(undefined);
  jest.mocked(logOut).mockResolvedValue(undefined);
});

test("a member signs in", async () => {
  jest.mocked(fetchCurrentUser).mockResolvedValue(member);
  const { result } = await signedOut();

  await act(() => result.current.signIn("priya@example.com", "secret"));

  expect(result.current.status).toBe("signedIn");
  expect(logOut).not.toHaveBeenCalled();
});

test.each([
  ["password", (auth: ReturnType<typeof useAuth>) => auth.signIn("admin@example.com", "secret")],
  ["OTP", (auth: ReturnType<typeof useAuth>) => auth.signInWithOtp("+919876543210", "565059")],
])("a staff account is signed straight back out after %s login", async (_, signIn) => {
  jest.mocked(fetchCurrentUser).mockRejectedValue(new ApiError(STAFF, 403));
  const { result } = await signedOut();

  let error: unknown;
  await act(() => signIn(result.current).catch((e) => void (error = e)));

  expect((error as Error).message).toBe(STAFF);
  expect(logOut).toHaveBeenCalled();
  expect(result.current.status).toBe("signedOut");
});

test("a profile that fails to load for another reason doesn't block sign-in", async () => {
  jest.mocked(fetchCurrentUser).mockRejectedValue(new ApiError("Couldn't load your profile.", 500));
  const { result } = await signedOut();

  await act(() => result.current.signIn("priya@example.com", "secret"));

  expect(result.current.status).toBe("signedIn");
  expect(logOut).not.toHaveBeenCalled();
});

test("a saved staff session from an older build is ended on launch", async () => {
  jest.mocked(loadSession).mockResolvedValue(true);
  jest.mocked(fetchCurrentUser).mockRejectedValue(new ApiError(STAFF, 403));

  const { result } = await renderHook(() => useAuth(), { wrapper });

  await waitFor(() => expect(result.current.status).toBe("signedOut"));
  expect(logOut).toHaveBeenCalled();
});
