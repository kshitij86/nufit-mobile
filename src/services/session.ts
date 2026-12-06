import * as SecureStore from "expo-secure-store";
import { AUTH_BASE_URL } from "../config";
import { RegisterRequest } from "../utils/registration";
import { ApiError, NetworkError, PostOptions, UserFacingError, deleteJson, getJson, postJson, putJson } from "./http";

const ACCESS_KEY = "nufit.accessToken";
const REFRESH_KEY = "nufit.refreshToken";

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export class SessionExpiredError extends UserFacingError {
  constructor() {
    super("Your session has expired. Please log in again.");
    this.name = "SessionExpiredError";
  }
}

let tokens: { access: string; refresh: string } | null = null;
let refreshing: Promise<boolean> | null = null;
const expiredListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

export async function loadSession(): Promise<boolean> {
  const [access, refresh] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_KEY),
    SecureStore.getItemAsync(REFRESH_KEY),
  ]);
  tokens = access && refresh ? { access, refresh } : null;
  return tokens !== null;
}

async function saveSession(pair: TokenPair) {
  if (!pair?.access_token || !pair?.refresh_token) throw new ApiError("Something went wrong. Please try again.", 200);
  tokens = { access: pair.access_token, refresh: pair.refresh_token };
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, pair.access_token),
    SecureStore.setItemAsync(REFRESH_KEY, pair.refresh_token),
  ]);
}

async function clearSession() {
  tokens = null;
  await Promise.all([SecureStore.deleteItemAsync(ACCESS_KEY), SecureStore.deleteItemAsync(REFRESH_KEY)]).catch(() => {});
}

async function expireSession(): Promise<never> {
  await clearSession();
  expiredListeners.forEach((listener) => listener());
  throw new SessionExpiredError();
}

/**
 * `username` is an email or a mobile number. An email also goes as `email`, which API versions from
 * before `username` existed still read.
 */
export async function logIn(username: string, password: string) {
  const pair = await postJson<TokenPair>(
    `${AUTH_BASE_URL}/login`,
    username.includes("@") ? { username, email: username, password } : { username, password },
    { fallbackError: "Couldn't log you in. Please try again." }
  );
  await saveSession(pair);
}

/** Texts (or, until SMS registration is approved, calls with) a login code. `phoneNumber` is E.164. */
export async function sendLoginOtp(phoneNumber: string) {
  await postJson(
    `${AUTH_BASE_URL}/otp/send`,
    { phone_number: phoneNumber },
    { fallbackError: "Couldn't send you a code. Please try again." }
  );
}

/** Logs in with a code from sendLoginOtp; the tokens are saved exactly as after logIn. */
export async function logInWithOtp(phoneNumber: string, otp: string) {
  const pair = await postJson<TokenPair>(
    `${AUTH_BASE_URL}/otp/verify`,
    { phone_number: phoneNumber, otp },
    { fallbackError: "Couldn't log you in. Please try again." }
  );
  await saveSession(pair);
}

export async function register(request: RegisterRequest) {
  await postJson(`${AUTH_BASE_URL}/register`, request, {
    fallbackError: "Couldn't create your account. Please try again.",
  });
}

const isUnauthorized = (e: unknown) => e instanceof ApiError && e.status === 401;

const LOGOUT_TIMEOUT_MS = 10_000;

// Revokes the refresh token server-side. /logout needs a valid access token, so if it has expired,
// trade the refresh token for a new pair (which revokes the old refresh token) and revoke that instead.
// Access tokens are short-lived JWTs the server can't revoke; deleting them locally is what ends them.
export async function revokeSession(accessToken: string, refreshToken: string): Promise<void> {
  const logout = (access: string, refresh: string) =>
    postJson(`${AUTH_BASE_URL}/logout`, { refresh_token: refresh }, { token: access, timeoutMs: LOGOUT_TIMEOUT_MS });
  try {
    await logout(accessToken, refreshToken);
    return;
  } catch (e) {
    if (!isUnauthorized(e)) return;
  }
  try {
    const pair = await postJson<TokenPair>(
      `${AUTH_BASE_URL}/refresh`,
      { refresh_token: refreshToken },
      { timeoutMs: LOGOUT_TIMEOUT_MS }
    );
    if (pair?.access_token && pair?.refresh_token) await logout(pair.access_token, pair.refresh_token);
  } catch {
    // The refresh token was already invalid, or the server is unreachable: nothing more to do.
  }
}

// Clears local tokens straight away so the user is signed out at once; revocation is best effort.
export async function logOut() {
  const current = tokens;
  await clearSession();
  if (current) revokeSession(current.access, current.refresh).catch(() => {});
}

// Resolves false when the server rejects the refresh token. Network and server errors propagate,
// so a flaky connection doesn't log the user out.
function refreshTokens(): Promise<boolean> {
  if (!refreshing) {
    const refreshToken = tokens?.refresh;
    refreshing = (async () => {
      if (!refreshToken) return false;
      try {
        await saveSession(await postJson<TokenPair>(`${AUTH_BASE_URL}/refresh`, { refresh_token: refreshToken }));
        return true;
      } catch (e) {
        if (e instanceof NetworkError || (e instanceof ApiError && e.status >= 500)) throw e;
        return false;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

type AuthOptions = Omit<PostOptions, "token">;

// POST with the access token. On a 401, refreshes once and retries once; if that fails the
// session is cleared, listeners are told, and SessionExpiredError is thrown.
export function authPost<T>(url: string, body: unknown, options?: AuthOptions): Promise<T> {
  return withAccessToken((token) => postJson<T>(url, body, { ...options, token }));
}

// PUT with the same refresh-and-retry behaviour as authPost.
export function authPut<T>(url: string, body: unknown, options?: AuthOptions): Promise<T> {
  return withAccessToken((token) => putJson<T>(url, body, { ...options, token }));
}

// GET with the same refresh-and-retry behaviour as authPost.
export function authGet<T>(url: string, options?: AuthOptions): Promise<T> {
  return withAccessToken((token) => getJson<T>(url, { ...options, token }));
}

// DELETE with the same refresh-and-retry behaviour as authPost.
export function authDelete<T>(url: string, options?: AuthOptions): Promise<T> {
  return withAccessToken((token) => deleteJson<T>(url, { ...options, token }));
}

async function withAccessToken<T>(send: (token: string) => Promise<T>): Promise<T> {
  const token = tokens?.access;
  if (!token) return expireSession();
  try {
    return await send(token);
  } catch (e) {
    if (!isUnauthorized(e)) throw e;
  }

  // Another request may already have refreshed while this one was in flight.
  if (tokens?.access === token && !(await refreshTokens())) return expireSession();
  const retryToken = tokens?.access;
  if (!retryToken) return expireSession();
  try {
    return await send(retryToken);
  } catch (e) {
    if (isUnauthorized(e)) return expireSession();
    throw e;
  }
}
