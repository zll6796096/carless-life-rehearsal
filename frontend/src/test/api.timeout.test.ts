import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getDataQualityReport, runDiagnosis } from "../services/api";
import type { DemoFixture } from "../types";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each(["headers", "body"])("aborts an API request stalled at its %s, with no automatic retry", async stage => {
  const stalled = new Promise<never>(() => {});
  const headersReceived = new Response();
  vi.spyOn(headersReceived, "json").mockReturnValue(stalled);
  const fetchMock = vi.fn<typeof fetch>().mockReturnValue(
    stage === "headers" ? stalled : Promise.resolve(headersReceived)
  );
  vi.stubGlobal("fetch", fetchMock);
  const rejected = vi.fn();
  void getDataQualityReport().catch(rejected);
  await vi.advanceTimersByTimeAsync(60_000);

  expect(rejected).toHaveBeenCalledWith(expect.objectContaining({ name: "ApiTimeoutError" }));
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it("allows a cold diagnosis to finish after a minute and clears the deadline", async () => {
  let resolve!: (value: Response) => void;
  const fetchMock = vi.fn<typeof fetch>(() => new Promise(done => { resolve = done; }));
  vi.stubGlobal("fetch", fetchMock);
  const pending = runDiagnosis({} as DemoFixture);
  await vi.advanceTimersByTimeAsync(90_000);
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(false);
  resolve(Response.json({ life_score: 55 }));
  await expect(pending).resolves.toEqual({ life_score: 55 });
  expect(vi.getTimerCount()).toBe(0);
});

it("retains HTTP and JSON failures and cancels their deadlines", async () => {
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response("not JSON"));
  vi.stubGlobal("fetch", fetchMock);
  await expect(getDataQualityReport()).rejects.toThrow("503");
  await expect(getDataQualityReport()).rejects.toBeInstanceOf(SyntaxError);
  expect(vi.getTimerCount()).toBe(0);
});
