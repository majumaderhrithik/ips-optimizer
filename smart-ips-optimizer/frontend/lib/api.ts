/**
 * API client for Smart IPS Load Optimizer backend.
 * All requests route through the configured NEXT_PUBLIC_API_URL.
 */

import type {
  CalculationRequest,
  CalculationResponse,
  PresetMap,
} from "../types";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// ─── Helper ───────────────────────────────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(
      typeof err.detail === "string"
        ? err.detail
        : JSON.stringify(err.detail)
    );
  }

  return res.json() as Promise<T>;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Fetch all preset profiles from backend */
export async function fetchPresets(): Promise<{ presets: PresetMap }> {
  return apiFetch<{ presets: PresetMap }>("/presets");
}

/** Submit calculation request */
export async function calculate(
  payload: CalculationRequest
): Promise<CalculationResponse> {
  return apiFetch<CalculationResponse>("/calculate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Fetch recent calculation history */
export async function fetchHistory(limit = 5): Promise<{
  history: Array<Record<string, unknown>>;
}> {
  return apiFetch<{ history: Array<Record<string, unknown>> }>(
    `/history?limit=${limit}`
  );
}
