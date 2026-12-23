"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";
import { marketFeed } from "@/lib/market/feed";
import type { FeedStats, StockQuote } from "@/lib/market/types";
import type { SymbolCode } from "@/lib/stocks";
import {
  alertsStore,
  type AlertToast,
  type PriceAlert,
} from "@/lib/store/alertsStore";
import {
  computePortfolioSummary,
  portfolioStore,
  type Holding,
  type PortfolioSnapshot,
  type PortfolioSummary,
} from "@/lib/store/portfolioStore";
import {
  watchlistStore,
  type WatchlistSnapshot,
} from "@/lib/store/watchlistStore";

export type HoldingSortKey = "pnl" | "symbol" | "currentValue";
export type SortDirection = "asc" | "desc";

const SERVER_EMPTY_SYMBOLS: SymbolCode[] = [];

const subscribeAnyPortfolioTick = (listener: () => void): (() => void) => {
  const unsubPortfolio = portfolioStore.subscribe(listener);
  const unsubFeed = marketFeed.subscribeAnySymbol(listener);
  return () => {
    unsubPortfolio();
    unsubFeed();
  };
};

function summariesEqual(a: PortfolioSummary, b: PortfolioSummary): boolean {
  return (
    a.totalInvestedPaise === b.totalInvestedPaise &&
    a.totalCurrentValuePaise === b.totalCurrentValuePaise &&
    a.totalPnlPaise === b.totalPnlPaise &&
    a.totalPnlBps === b.totalPnlBps &&
    a.balancePaise === b.balancePaise &&
    a.holdingCount === b.holdingCount
  );
}

function symbolListsEqual(a: SymbolCode[], b: SymbolCode[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function useStockQuote(symbol: SymbolCode): StockQuote {
  const subscribe = useCallback(
    (listener: () => void) => marketFeed.subscribeSymbol(symbol, listener),
    [symbol]
  );
  const getSnapshot = useCallback(
    () => marketFeed.getQuote(symbol),
    [symbol]
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useFeedStats(): FeedStats {
  const subscribe = useCallback(
    (listener: () => void) => marketFeed.subscribeStats(listener),
    []
  );
  const getSnapshot = useCallback(() => marketFeed.getStats(), []);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useWatchlists(): WatchlistSnapshot {
  return useSyncExternalStore(
    watchlistStore.subscribe,
    watchlistStore.getSnapshot,
    watchlistStore.getServerSnapshot
  );
}

export function usePortfolio(): PortfolioSnapshot {
  return useSyncExternalStore(
    portfolioStore.subscribe,
    portfolioStore.getSnapshot,
    portfolioStore.getServerSnapshot
  );
}

export function useHolding(symbol: SymbolCode): Holding | undefined {
  const getSnapshot = useCallback(
    () => portfolioStore.getHolding(symbol),
    [symbol]
  );
  const getServerSnapshot = useCallback(
    () => portfolioStore.getServerSnapshot().holdings[symbol],
    [symbol]
  );

  return useSyncExternalStore(
    portfolioStore.subscribe,
    getSnapshot,
    getServerSnapshot
  );
}

export function usePortfolioSummary(): PortfolioSummary {
  const cacheRef = useRef<PortfolioSummary | null>(null);
  const serverCacheRef = useRef<PortfolioSummary | null>(null);

  const getSnapshot = useCallback((): PortfolioSummary => {
    const next = computePortfolioSummary(portfolioStore.getSnapshot(), marketFeed);
    const prev = cacheRef.current;
    if (prev && summariesEqual(prev, next)) {
      return prev;
    }
    cacheRef.current = next;
    return next;
  }, []);

  const getServerSnapshot = useCallback((): PortfolioSummary => {
    if (!serverCacheRef.current) {
      serverCacheRef.current = computePortfolioSummary(
        portfolioStore.getServerSnapshot(),
        marketFeed
      );
    }
    return serverCacheRef.current;
  }, []);

  return useSyncExternalStore(
    subscribeAnyPortfolioTick,
    getSnapshot,
    getServerSnapshot
  );
}

export function useSortedHoldingSymbols(
  sortKey: HoldingSortKey,
  sortDir: SortDirection,
  pauseReorder = false
): SymbolCode[] {
  const cacheRef = useRef<SymbolCode[]>(SERVER_EMPTY_SYMBOLS);
  const prevConfigRef = useRef<{ sortKey: HoldingSortKey; sortDir: SortDirection }>({
    sortKey,
    sortDir,
  });

  const getSnapshot = useCallback((): SymbolCode[] => {
    const holdings = Object.values(portfolioStore.getSnapshot().holdings);
    if (holdings.length === 0) {
      if (cacheRef.current.length === 0) return cacheRef.current;
      cacheRef.current = SERVER_EMPTY_SYMBOLS;
      return SERVER_EMPTY_SYMBOLS;
    }

    const configChanged =
      prevConfigRef.current.sortKey !== sortKey ||
      prevConfigRef.current.sortDir !== sortDir;
    prevConfigRef.current = { sortKey, sortDir };

    // When reordering is paused, keep existing row positions stable while syncing adds/removes
    if (pauseReorder && !configChanged && cacheRef.current.length > 0) {
      const heldSet = new Set<SymbolCode>(holdings.map((h) => h.symbol));
      const kept = cacheRef.current.filter((sym) => heldSet.has(sym));
      const keptSet = new Set<SymbolCode>(kept);
      for (const h of holdings) {
        if (!keptSet.has(h.symbol)) {
          kept.push(h.symbol);
        }
      }
      if (symbolListsEqual(cacheRef.current, kept)) {
        return cacheRef.current;
      }
      cacheRef.current = kept;
      return kept;
    }

    const dirMultiplier = sortDir === "asc" ? 1 : -1;
    const sorted = holdings
      .map((holding) => {
        const ltpPaise = marketFeed.getQuote(holding.symbol).ltpPaise;
        const currentValuePaise = holding.qty * ltpPaise;
        const pnlPaise = currentValuePaise - holding.totalCostPaise;
        return {
          symbol: holding.symbol,
          currentValuePaise,
          pnlPaise,
        };
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === "symbol") {
          cmp = a.symbol.localeCompare(b.symbol);
        } else if (sortKey === "currentValue") {
          cmp = a.currentValuePaise - b.currentValuePaise;
        } else {
          cmp = a.pnlPaise - b.pnlPaise;
        }
        if (cmp !== 0) return cmp * dirMultiplier;
        return a.symbol.localeCompare(b.symbol);
      })
      .map((item) => item.symbol);

    if (symbolListsEqual(cacheRef.current, sorted)) {
      return cacheRef.current;
    }
    cacheRef.current = sorted;
    return sorted;
  }, [pauseReorder, sortDir, sortKey]);

  const getServerSnapshot = useCallback((): SymbolCode[] => SERVER_EMPTY_SYMBOLS, []);

  return useSyncExternalStore(
    subscribeAnyPortfolioTick,
    getSnapshot,
    getServerSnapshot
  );
}

export function useAlerts(): PriceAlert[] {
  return useSyncExternalStore(
    alertsStore.subscribe,
    alertsStore.getSnapshot,
    alertsStore.getServerSnapshot
  );
}

export function useToasts(): AlertToast[] {
  return useSyncExternalStore(
    alertsStore.subscribeToasts,
    alertsStore.getToasts,
    alertsStore.getServerToasts
  );
}
