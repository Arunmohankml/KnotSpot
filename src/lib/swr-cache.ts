// Lightweight zero-dependency Stale-While-Revalidate cache
// Uses in-memory Map for 0ms intra-session reads and localStorage for instant app launches.

const memCache = new Map<string, { ts: number; data: unknown }>();
const PREFIX = "ks_swr_v2:";
const SCOPE_KEY = "ks_swr_uid";

export function getCached<T>(key: string, maxAgeMs = 30 * 60 * 1000): T | null {
  const now = Date.now();
  const mem = memCache.get(key);
  if (mem && now - mem.ts < maxAgeMs) {
    return mem.data as T;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (now - parsed.ts < maxAgeMs) {
      memCache.set(key, parsed);
      return parsed.data;
    }
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore storage errors
  }
  return null;
}

export function getCacheTimestamp(key: string): number | null {
  const mem = memCache.get(key);
  if (mem) return mem.ts;
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number };
    return typeof parsed.ts === "number" ? parsed.ts : null;
  } catch {
    return null;
  }
}

export function setCached<T>(key: string, data: T): void {
  const entry = { ts: Date.now(), data };
  memCache.set(key, entry);
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // quota exceeded or disabled — memory cache still works
  }
}

export function invalidateCached(key: string): void {
  memCache.delete(key);
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

export function clearAllCached(): void {
  memCache.clear();
  if (typeof window === "undefined") return;
  try {
    const toDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(PREFIX) || k === SCOPE_KEY)) {
        toDelete.push(k);
      }
    }
    for (const k of toDelete) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

export function ensureCacheUserScope(userId: number): void {
  if (typeof window === "undefined") return;
  try {
    const existing = localStorage.getItem(SCOPE_KEY);
    const next = String(userId);
    if (existing && existing !== next) {
      clearAllCached();
    }
    localStorage.setItem(SCOPE_KEY, next);
  } catch {
    // ignore
  }
}
