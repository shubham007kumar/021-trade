export const STORAGE_KEYS = {
  watchlists: "021trade:watchlists",
  portfolio: "021trade:portfolio",
  alerts: "021trade:alerts",
  theme: "021trade:theme",
} as const;

interface StorageEnvelope<T> {
  version: number;
  updatedAt: number;
  data: T;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Safely reads and validates a versioned JSON envelope from localStorage.
 * Returns null on SSR, missing entry, corrupt JSON, version mismatch, or invalid schema.
 */
export function readStorage<T>(
  key: string,
  expectedVersion: number,
  validate: (data: unknown) => data is T
): T | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed)) return null;
    if (parsed.version !== expectedVersion) return null;
    if (typeof parsed.updatedAt !== "number" || !Number.isFinite(parsed.updatedAt)) {
      return null;
    }
    if (!validate(parsed.data)) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

/**
 * Safely writes a versioned JSON envelope to localStorage.
 * Swallows QuotaExceededError and serialization issues without crashing the UI.
 */
export function writeStorage<T>(key: string, version: number, data: T): boolean {
  if (typeof window === "undefined") return false;

  try {
    const envelope: StorageEnvelope<T> = {
      version,
      updatedAt: Date.now(),
      data,
    };
    window.localStorage.setItem(key, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}
