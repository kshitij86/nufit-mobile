import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { loadSession, logIn, logInWithOtp, logOut, onSessionExpired, register } from "../services/session";
import { CurrentUser, fetchCurrentUser } from "../services/user";
import { unregisterDevice } from "../services/devices";
import { ApiError, userMessage } from "../services/http";
import { RegisterRequest } from "../utils/registration";

type AuthStatus = "loading" | "signedOut" | "signedIn";

interface AuthContextValue {
  status: AuthStatus;
  /** The signed-in user's profile; null while it loads, if loading failed, or when signed out. */
  user: CurrentUser | null;
  /** Why the profile couldn't be loaded, if it couldn't. */
  userError: string | null;
  reloadUser: () => void;
  /** `username` is an email or a mobile number. */
  signIn: (username: string, password: string) => Promise<void>;
  /** Logs in with a code texted or read out to `phoneNumber` (E.164). */
  signInWithOtp: (phoneNumber: string, otp: string) => Promise<void>;
  /** Creates the account; rejects with AccountCreatedError if the follow-up login fails. */
  signUp: (request: RegisterRequest) => Promise<void>;
  signOut: () => Promise<void>;
}

export class AccountCreatedError extends Error {
  constructor(readonly cause: unknown) {
    super("Your account was created. Please log in.");
    this.name = "AccountCreatedError";
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Staff and members share /auth/login; the API answers a staff token on member routes with 403.
const isStaffAccount = (e: unknown) => e instanceof ApiError && e.status === 403;

// Keeps clinic team accounts out of the app: signs straight back out and rejects with the
// server's message. Other profile errors don't block sign-in; the profile screen shows them.
async function ensureMemberAccount() {
  try {
    await fetchCurrentUser();
  } catch (e) {
    if (!isStaffAccount(e)) return;
    await logOut();
    throw e;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [userRequest, setUserRequest] = useState(0);

  useEffect(() => {
    let active = true;
    loadSession()
      .then((hasSession) => active && setStatus(hasSession ? "signedIn" : "signedOut"))
      .catch(() => active && setStatus("signedOut"));
    const unsubscribe = onSessionExpired(() => setStatus("signedOut"));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (status !== "signedIn") return;
    let active = true;
    fetchCurrentUser()
      .then((u) => active && setUser(u))
      .catch((e) => {
        if (!active) return;
        // A staff session saved by an older build: end it rather than show an empty app.
        if (isStaffAccount(e)) logOut().finally(() => active && setStatus("signedOut"));
        else setUserError(userMessage(e));
      });
    // Forget the profile on sign-out, and show the loading state again on a retry.
    return () => {
      active = false;
      setUser(null);
      setUserError(null);
    };
  }, [status, userRequest]);

  const reloadUser = useCallback(() => setUserRequest((n) => n + 1), []);

  const signIn = useCallback(async (username: string, password: string) => {
    await logIn(username, password);
    await ensureMemberAccount();
    setStatus("signedIn");
  }, []);

  const signInWithOtp = useCallback(async (phoneNumber: string, otp: string) => {
    await logInWithOtp(phoneNumber, otp);
    await ensureMemberAccount();
    setStatus("signedIn");
  }, []);

  const signUp = useCallback(async (request: RegisterRequest) => {
    await register(request);
    try {
      await logIn(request.email, request.password);
    } catch (e) {
      throw new AccountCreatedError(e);
    }
    setStatus("signedIn");
  }, []);

  const signOut = useCallback(async () => {
    // While the session is still valid: stop this user's pushes reaching the phone.
    await unregisterDevice();
    await logOut();
    setStatus("signedOut");
  }, []);

  const value = useMemo(
    () => ({ status, user, userError, reloadUser, signIn, signInWithOtp, signUp, signOut }),
    [status, user, userError, reloadUser, signIn, signInWithOtp, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
