import { API_HOST } from "../../config";
import { checkInStreak } from "../journey";
import { logIn, logOut } from "../session";
import { FetchMock, jsonResponse, mockFetch, requestOf, tokens } from "../../test/fetchMock";

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

const ME = `${API_HOST}/api/v1/users/me`;
let fetchMock: FetchMock;

beforeEach(async () => {
  await logOut();
  fetchMock = mockFetch();
  fetchMock.mockResolvedValueOnce(jsonResponse(200, tokens("1")));
  await logIn("vikram@example.com", "secret");
  fetchMock.mockReset();
});

test("checking in posts today's open and maps the streak", async () => {
  fetchMock.mockResolvedValueOnce(
    jsonResponse(200, { active: true, days: 12, last_7: [true, false, true, true, true, true, true] })
  );

  const streak = await checkInStreak();

  expect(requestOf(fetchMock, 0)).toMatchObject({ url: `${ME}/streak/check-in`, method: "POST" });
  expect(streak).toMatchObject({
    active: true,
    days: 12,
    headline: "12 days of showing up.",
    week: [true, false, true, true, true, true, true],
  });
});

test("before the programme starts the streak is inactive", async () => {
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { active: false, days: 0, last_7: Array(7).fill(false) }));
  expect((await checkInStreak()).active).toBe(false);
});

test("a malformed response is an error", async () => {
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { active: true }));
  await expect(checkInStreak()).rejects.toThrow("Couldn't load your steady days");
});
