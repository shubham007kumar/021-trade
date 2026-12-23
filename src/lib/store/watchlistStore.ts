import { isSymbolCode, type SymbolCode } from "@/lib/stocks";
import { STORAGE_KEYS, readStorage, writeStorage } from "@/lib/store/persistence";
import { publishSync, subscribeSync } from "@/lib/store/sync";

export interface Watchlist {
  id: string;
  name: string;
  symbols: SymbolCode[];
  createdAt: number;
  updatedAt: number;
}

export interface WatchlistSnapshot {
  watchlists: Watchlist[];
  activeWatchlistId: string;
}

export type WatchlistActionResult = { ok: true } | { ok: false; error: string };
export type CreateWatchlistResult =
  | { ok: true; watchlist: Watchlist }
  | { ok: false; error: string };

const STORAGE_VERSION = 1;
const MAX_NAME_LENGTH = 40;

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `wl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultWatchlists(): WatchlistSnapshot {
  const watchlists: Watchlist[] = [
    {
      id: "wl-core",
      name: "Core Large Caps",
      symbols: ["RELIANCE", "HDFCBANK", "ICICIBANK", "LT", "BHARTIARTL"],
      createdAt: 0,
      updatedAt: 0,
    },
    {
      id: "wl-it-banking",
      name: "IT & Banking",
      symbols: ["TCS", "INFY", "HDFCBANK", "SBIN", "AXISBANK"],
      createdAt: 0,
      updatedAt: 0,
    },
  ];

  return {
    watchlists,
    activeWatchlistId: watchlists[0].id,
  };
}

function isValidWatchlistSnapshot(data: unknown): data is WatchlistSnapshot {
  if (typeof data !== "object" || data === null) return false;
  const candidate = data as Record<string, unknown>;
  if (!Array.isArray(candidate.watchlists)) return false;
  if (typeof candidate.activeWatchlistId !== "string") return false;

  const seenIds = new Set<string>();
  for (const item of candidate.watchlists) {
    if (typeof item !== "object" || item === null) return false;
    const wl = item as Record<string, unknown>;
    if (typeof wl.id !== "string" || !wl.id || seenIds.has(wl.id)) return false;
    if (typeof wl.name !== "string" || wl.name.trim().length === 0) return false;
    if (!Array.isArray(wl.symbols)) return false;
    if (typeof wl.createdAt !== "number" || !Number.isFinite(wl.createdAt)) return false;
    if (typeof wl.updatedAt !== "number" || !Number.isFinite(wl.updatedAt)) return false;
    for (const sym of wl.symbols) {
      if (typeof sym !== "string" || !isSymbolCode(sym)) return false;
    }
    seenIds.add(wl.id);
  }

  if (
    candidate.watchlists.length > 0 &&
    !seenIds.has(candidate.activeWatchlistId)
  ) {
    return false;
  }

  return true;
}

function validateName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Watchlist name cannot be empty." };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `Watchlist name must be ${MAX_NAME_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, name: trimmed };
}

class WatchlistStore {
  private readonly serverSnapshot: WatchlistSnapshot = createDefaultWatchlists();
  private snapshot: WatchlistSnapshot = this.serverSnapshot;
  private readonly listeners = new Set<() => void>();
  private hydrated = false;
  private syncUnsub: (() => void) | null = null;

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private commit(next: WatchlistSnapshot, persist = true): void {
    this.snapshot = next;
    if (persist) {
      const updatedAt = Date.now();
      writeStorage(STORAGE_KEYS.watchlists, STORAGE_VERSION, next);
      publishSync("watchlists", updatedAt);
    }
    this.emit();
  }

  hydrate(): void {
    if (typeof window === "undefined" || this.hydrated) return;
    this.hydrated = true;

    const stored = readStorage(
      STORAGE_KEYS.watchlists,
      STORAGE_VERSION,
      isValidWatchlistSnapshot
    );
    if (stored) {
      this.snapshot = stored;
      this.emit();
    }

    this.syncUnsub = subscribeSync("watchlists", () => {
      this.reloadFromStorage();
    });
  }

  reloadFromStorage(): void {
    const stored = readStorage(
      STORAGE_KEYS.watchlists,
      STORAGE_VERSION,
      isValidWatchlistSnapshot
    );
    if (stored) {
      this.snapshot = stored;
    } else {
      this.snapshot = createDefaultWatchlists();
    }
    this.emit();
  }

  disposeSync(): void {
    if (this.syncUnsub) {
      this.syncUnsub();
      this.syncUnsub = null;
    }
    this.hydrated = false;
  }

  getSnapshot = (): WatchlistSnapshot => this.snapshot;

  getServerSnapshot = (): WatchlistSnapshot => this.serverSnapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setActiveWatchlist(id: string): void {
    if (id === this.snapshot.activeWatchlistId) return;
    const exists = this.snapshot.watchlists.some((wl) => wl.id === id);
    if (!exists) return;

    this.commit({
      watchlists: this.snapshot.watchlists,
      activeWatchlistId: id,
    });
  }

  createWatchlist(rawName: string): CreateWatchlistResult {
    const validation = validateName(rawName);
    if (!validation.ok) return validation;

    const now = Date.now();
    const watchlist: Watchlist = {
      id: createId(),
      name: validation.name,
      symbols: [],
      createdAt: now,
      updatedAt: now,
    };

    this.commit({
      watchlists: [...this.snapshot.watchlists, watchlist],
      activeWatchlistId: watchlist.id,
    });

    return { ok: true, watchlist };
  }

  renameWatchlist(id: string, rawName: string): WatchlistActionResult {
    const validation = validateName(rawName);
    if (!validation.ok) return validation;

    const index = this.snapshot.watchlists.findIndex((wl) => wl.id === id);
    if (index === -1) {
      return { ok: false, error: "Watchlist not found." };
    }

    const updatedList = this.snapshot.watchlists.slice();
    updatedList[index] = {
      ...updatedList[index],
      name: validation.name,
      updatedAt: Date.now(),
    };

    this.commit({
      watchlists: updatedList,
      activeWatchlistId: this.snapshot.activeWatchlistId,
    });

    return { ok: true };
  }

  deleteWatchlist(id: string): WatchlistActionResult {
    const exists = this.snapshot.watchlists.some((wl) => wl.id === id);
    if (!exists) {
      return { ok: false, error: "Watchlist not found." };
    }

    const remaining = this.snapshot.watchlists.filter((wl) => wl.id !== id);
    const nextActiveId =
      this.snapshot.activeWatchlistId === id
        ? remaining[0]?.id ?? ""
        : this.snapshot.activeWatchlistId;

    this.commit({
      watchlists: remaining,
      activeWatchlistId: nextActiveId,
    });

    return { ok: true };
  }

  addStock(watchlistId: string, symbol: SymbolCode): void {
    if (!isSymbolCode(symbol)) return;
    const index = this.snapshot.watchlists.findIndex((wl) => wl.id === watchlistId);
    if (index === -1) return;

    const target = this.snapshot.watchlists[index];
    if (target.symbols.includes(symbol)) return;

    const updatedList = this.snapshot.watchlists.slice();
    updatedList[index] = {
      ...target,
      symbols: [...target.symbols, symbol],
      updatedAt: Date.now(),
    };

    this.commit({
      watchlists: updatedList,
      activeWatchlistId: this.snapshot.activeWatchlistId,
    });
  }

  removeStock(watchlistId: string, symbol: SymbolCode): void {
    const index = this.snapshot.watchlists.findIndex((wl) => wl.id === watchlistId);
    if (index === -1) return;

    const target = this.snapshot.watchlists[index];
    if (!target.symbols.includes(symbol)) return;

    const updatedList = this.snapshot.watchlists.slice();
    updatedList[index] = {
      ...target,
      symbols: target.symbols.filter((sym) => sym !== symbol),
      updatedAt: Date.now(),
    };

    this.commit({
      watchlists: updatedList,
      activeWatchlistId: this.snapshot.activeWatchlistId,
    });
  }

  reorderStocks(watchlistId: string, fromIndex: number, toIndex: number): void {
    if (fromIndex === toIndex) return;
    const index = this.snapshot.watchlists.findIndex((wl) => wl.id === watchlistId);
    if (index === -1) return;

    const target = this.snapshot.watchlists[index];
    const len = target.symbols.length;
    if (fromIndex < 0 || fromIndex >= len || toIndex < 0 || toIndex >= len) return;

    const nextSymbols = target.symbols.slice();
    const [moved] = nextSymbols.splice(fromIndex, 1);
    nextSymbols.splice(toIndex, 0, moved);

    const updatedList = this.snapshot.watchlists.slice();
    updatedList[index] = {
      ...target,
      symbols: nextSymbols,
      updatedAt: Date.now(),
    };

    this.commit({
      watchlists: updatedList,
      activeWatchlistId: this.snapshot.activeWatchlistId,
    });
  }

  reset(): void {
    this.commit(createDefaultWatchlists());
  }
}

export const watchlistStore = new WatchlistStore();
