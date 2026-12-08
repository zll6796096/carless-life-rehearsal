import type { DataQualityReport, DemoFixture, LifeDiagnosis, RehearsalTaskList } from "../types";

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined" && window.__APP_CONFIG__?.API_BASE_URL) {
    const runtimeUrl = window.__APP_CONFIG__.API_BASE_URL.trim();
    if (runtimeUrl) {
      return runtimeUrl.endsWith("/") ? runtimeUrl.slice(0, -1) : runtimeUrl;
    }
  }
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === "string") {
    return envUrl.trim().endsWith("/") ? envUrl.trim().slice(0, -1) : envUrl.trim();
  }
  return "http://localhost:8000";
}

export class ApiTimeoutError extends Error {
  constructor(path: string) {
    super(`API request timed out: ${path}`);
    this.name = "ApiTimeoutError";
  }
}

async function requestJson<T>(
  path: string,
  init?: Pick<RequestInit, "method" | "body">,
  timeoutMs = 60_000
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const controller = new AbortController();
  let timer: number | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      reject(new ApiTimeoutError(path));
      controller.abort();
    }, timeoutMs);
  });
  try {
    const json = fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json" },
      signal: controller.signal
    }).then(async response => {
      if (!response.ok) {
        throw new Error(`API request failed: ${path} (${response.status})`);
      }
      return await response.json() as T;
    });
    return await Promise.race([json, deadline]);
  } finally {
    window.clearTimeout(timer);
  }
}

export function getDemoFixture(): Promise<DemoFixture> {
  return requestJson<DemoFixture>(isHakusanPilot() ? "/fixtures/hakusan" : "/fixtures/demo");
}

export function isHakusanPilot(): boolean {
  return import.meta.env.VITE_DATA_PROFILE === "hakusan";
}

export function runDiagnosis(payload: DemoFixture): Promise<LifeDiagnosis> {
  return requestJson<LifeDiagnosis>("/diagnosis/run", {
    method: "POST",
    body: JSON.stringify(payload)
  }, 180_000);
}

export function generateRehearsals(diagnosis: LifeDiagnosis): Promise<RehearsalTaskList> {
  return requestJson<RehearsalTaskList>("/rehearsals/generate", {
    method: "POST",
    body: JSON.stringify(diagnosis)
  });
}

export function getDataQualityReport(): Promise<DataQualityReport> {
  return requestJson<DataQualityReport>("/data-quality");
}
