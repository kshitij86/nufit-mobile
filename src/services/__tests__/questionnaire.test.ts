import { API_HOST } from "../../config";
import { deleteReport, emptyAnswers, fetchQuestionnaire, InvestigationReport, reportAllowance, saveQuestionnaire, uploadReport } from "../questionnaire";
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

const URL = `${API_HOST}/api/v1/users/me/questionnaire`;
let fetchMock: FetchMock;

beforeEach(async () => {
  await logOut();
  fetchMock = mockFetch();
  fetchMock.mockResolvedValueOnce(jsonResponse(200, tokens("1")));
  await logIn("priya@example.com", "secret");
  fetchMock.mockReset();
});

test("loads answers in camelCase, filling gaps and every meal slot", async () => {
  fetchMock.mockResolvedValueOnce(
    jsonResponse(200, {
      answers: { height_cm: 162, family_history: { high_bp: true }, meals: [{ slot: "lunch", items: "Dal rice" }] },
      submitted_at: null,
      photos: [{ id: "p1", view: "front", url: "https://x/p1", uploaded_at: "2026-11-17T10:00:00Z" }],
    })
  );
  const state = await fetchQuestionnaire();
  expect(state.answers.heightCm).toBe(162);
  expect(state.answers.familyHistory).toEqual({ highBp: true });
  expect(state.answers.limitations).toEqual([]);
  expect(state.answers.meals).toHaveLength(8);
  expect(state.answers.meals.find((m) => m.slot === "lunch")?.items).toBe("Dal rice");
  expect(state.photos[0].uploadedAt).toBe("2026-11-17T10:00:00Z");
  expect(state.submittedAt).toBeNull();
});

test("saves with PUT in snake_case", async () => {
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { answers: {}, submitted_at: null, photos: [] }));
  await saveQuestionnaire({ ...emptyAnswers(), weightKg: 72.4, familyHistory: { heartDisease: false }, programNeed: "weight_loss" });
  const req = requestOf(fetchMock, 0);
  expect(req).toMatchObject({ url: URL, method: "PUT" });
  const sent = JSON.parse(fetchMock.mock.calls[0][1].body as string).answers;
  expect(sent.weight_kg).toBe(72.4);
  expect(sent.family_history).toEqual({ heart_disease: false });
  expect(sent.program_need).toBe("weight_loss");
});

const REPORT = { id: "r1", kind: "serum", file_name: "CBC Nov.pdf", size_bytes: 120_000, url: "https://x/r1", uploaded_at: "2026-11-30T10:00:00Z" };

const REPORT_CAMEL: InvestigationReport = { id: "r1", kind: "serum", fileName: "CBC Nov.pdf", sizeBytes: 120_000, url: "https://x/r1", uploadedAt: "2026-11-30T10:00:00Z" };

/** A picked PDF standing in for expo-file-system's File. */
function pickedPdf(size: number) {
  const upload = jest.fn(async (_url: string, opts: { onProgress?: (p: { bytesSent: number; totalBytes: number }) => void }) => {
    opts.onProgress?.({ bytesSent: size / 2, totalBytes: size });
    opts.onProgress?.({ bytesSent: size, totalBytes: size });
    return { status: 201, body: "", headers: {} };
  });
  return { file: { name: "CBC Nov.pdf", size, type: "application/pdf", upload } as never, upload };
}

test("loads investigation reports in camelCase", async () => {
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { answers: {}, submitted_at: null, photos: [], reports: [REPORT] }));
  const state = await fetchQuestionnaire();
  expect(state.reports).toEqual([{ id: "r1", kind: "serum", fileName: "CBC Nov.pdf", sizeBytes: 120_000, url: "https://x/r1", uploadedAt: "2026-11-30T10:00:00Z" }]);
});

test("uploads a report PDF straight to storage, reporting progress", async () => {
  const { file, upload } = pickedPdf(120_000);
  fetchMock
    .mockResolvedValueOnce(jsonResponse(200, { report_id: "r1", upload_url: "https://blob/r1?sas", upload_headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": "application/pdf" } }))
    .mockResolvedValueOnce(jsonResponse(200, REPORT))
    .mockResolvedValueOnce(jsonResponse(200, { answers: {}, submitted_at: null, photos: [], reports: [REPORT] }));
  const progress: number[] = [];
  const report = await uploadReport("serum", file, (p) => progress.push(p));

  const start = requestOf(fetchMock, 0);
  expect(start).toMatchObject({ url: `${URL}/reports`, method: "POST" });
  expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ kind: "serum", file_name: "CBC Nov.pdf", content_type: "application/pdf", size_bytes: 120_000 });
  expect(upload).toHaveBeenCalledWith("https://blob/r1?sas", expect.objectContaining({ httpMethod: "PUT", headers: expect.objectContaining({ "x-ms-blob-type": "BlockBlob" }) }));
  expect(progress).toEqual([0.5, 1]);
  expect(requestOf(fetchMock, 1)).toMatchObject({ url: `${URL}/reports/r1/complete`, method: "POST" });
  expect(report.fileName).toBe("CBC Nov.pdf");
});

test("refuses a PDF of 100 MB or more before uploading", async () => {
  const { file, upload } = pickedPdf(100 * 1024 * 1024);
  await expect(uploadReport("radiology", file, () => {})).rejects.toThrow("under 100 MB");
  expect(fetchMock).not.toHaveBeenCalled();
  expect(upload).not.toHaveBeenCalled();
});

test("removes a report with DELETE", async () => {
  fetchMock.mockResolvedValueOnce(jsonResponse(200, { answers: {}, submitted_at: null, photos: [], reports: [] }));
  const state = await deleteReport("r1");
  expect(requestOf(fetchMock, 0)).toMatchObject({ url: `${URL}/reports/r1`, method: "DELETE" });
  expect(state.reports).toEqual([]);
});

describe("reportAllowance (3 PDFs a week)", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.parse("2026-12-10T12:00:00Z");
  const at = (daysAgo: number) => ({ ...REPORT_CAMEL, uploadedAt: new Date(now - daysAgo * day).toISOString() });

  test("three this week leaves none, until the oldest of them is a week old", () => {
    const a = reportAllowance([at(1), at(2), at(3)], now);
    expect(a.left).toBe(0);
    expect(a.nextAt?.toISOString()).toBe(new Date(now + 4 * day).toISOString());
  });

  test("older reports don't count", () => {
    expect(reportAllowance([at(8), at(9), at(10), at(2)], now)).toEqual({ left: 2, nextAt: null });
  });
});
