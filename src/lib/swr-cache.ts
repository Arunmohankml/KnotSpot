// Lightweight zero-dependency Stale-While-Revalidate cache
// Uses in-memory Map for 0ms intra-session reads and sessionStorage for instant reloads.

const memCache = new Map<string, { ts: number; data: unknown }>();
const PREFIX = "ks_swr_v1:";

export function getCached<T>(key: string, maxAgeMs = 5 * 60 * 1000): T | null {
  const now = Date.now();
  const mem = memCache.get(key);
  if (mem && now - mem.ts < maxAgeMs) {
    return mem.data as T;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (now - parsed.ts < maxAgeMs) {
      memCache.set(key, parsed);
      return parsed.data;
    }
    sessionStorage.removeItem(PREFIX + key);
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setCached<T>(key: string, data: T): void {
  const entry = { ts: Date.now(), data };
  memCache.set(key, entry);
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // quota exceeded or disabled — memory cache still works
  }
}

export function invalidateCached(key: string): void {
  memCache.delete(key);
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}
