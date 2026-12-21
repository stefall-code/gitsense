import type { RecommendationResponse, TrendOverview, DiscoveryResponse, EcosystemsResponse, EcosystemDetail, StatsResponse, RepoSummary, AutoEcosystemsResponse, AutoEcosystemDetail } from "./types";

const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";

export async function getRecommendations(
  owner: string,
  repo: string,
  options?: { limit?: number; strategy?: string; debug?: boolean }
): Promise<RecommendationResponse> {
  const params = new URLSearchParams();
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.strategy) params.set("strategy", options.strategy);
  if (options?.debug) params.set("debug", "true");

  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(
    `${API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/recommendations${qs}`
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Request failed: ${res.status}`);
  }

  return res.json();
}

export async function getTrendOverview(
  window?: string
): Promise<TrendOverview> {
  const qs = window ? `?window=${window}` : "";
  const res = await fetch(`${API_BASE}/trends/overview${qs}`);

  if (!res.ok) {
    throw new Error(`Trend request failed: ${res.status}`);
  }

  return res.json();
}

export async function getDiscovery(
  owner: string,
  repo: string,
  options?: { limit?: number }
): Promise<DiscoveryResponse> {
  const params = new URLSearchParams();
  if (options?.limit) params.set("limit", String(options.limit));

  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(
    `${API_BASE}/discovery/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}${qs}`
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Discovery request failed: ${res.status}`);
  }

  return res.json();
}

export async function getEcosystems(): Promise<EcosystemsResponse> {
  const res = await fetch(`${API_BASE}/ecosystems`);
  if (!res.ok) {
    throw new Error(`Ecosystems request failed: ${res.status}`);
  }
  return res.json();
}

export async function getEcosystem(name: string): Promise<EcosystemDetail> {
  const res = await fetch(`${API_BASE}/ecosystem/${encodeURIComponent(name)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Ecosystem request failed: ${res.status}`);
  }
  return res.json();
}

export async function getAutoEcosystems(): Promise<AutoEcosystemsResponse> {
  const res = await fetch(`${API_BASE}/ecosystems/auto`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Auto ecosystems request failed: ${res.status}`);
  }
  return res.json();
}

export async function getAutoEcosystem(id: number): Promise<AutoEcosystemDetail> {
  const res = await fetch(`${API_BASE}/ecosystem/auto/${id}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Auto ecosystem request failed: ${res.status}`);
  }
  return res.json();
}

export async function getStats(): Promise<StatsResponse> {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) {
    throw new Error(`Stats request failed: ${res.status}`);
  }
  return res.json();
}

export async function getPopular(limit = 8): Promise<{ repos: RepoSummary[] }> {
  const res = await fetch(`${API_BASE}/repos/popular?limit=${limit}`);
  if (!res.ok) {
    throw new Error(`Popular repos request failed: ${res.status}`);
  }
  return res.json();
}

export function parseRepoInput(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim();

  // URL format: https://github.com/owner/repo
  const urlMatch = trimmed.match(/github\.com\/([^/]+)\/([^/]+)/);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  // owner/name format
  const parts = trimmed.split("/");
  if (parts.length === 2 && parts[0] && parts[1]) {
    return { owner: parts[0], repo: parts[1] };
  }

  return null;
}
