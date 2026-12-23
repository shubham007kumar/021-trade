import { beforeEach, describe, expect, it } from "vitest";
import { MarketFeed } from "@/lib/market/feed";
import { WALLET_STARTING_BALANCE_PAISE } from "@/lib/money";
import { STORAGE_KEYS } from "@/lib/store/persistence";
import {
  PortfolioStore,
  computePortfolioSummary,
} from "@/lib/store/portfolioStore";

describe("PortfolioStore", () => {
  let feed: MarketFeed;
  let store: PortfolioStore;

  beforeEach(() => {
    window.localStorage.clear();
    feed = new MarketFeed({ seed: 10 });
    store = new PortfolioStore(feed);
  });

  it("starts with ₹10,00,000.00 wallet balance and empty holdings/orders", () => {
    const snap = store.getSnapshot();
    expect(snap.balancePaise).toBe(WALLET_STARTING_BALANCE_PAISE);
    expect(Object.keys(snap.holdings)).toHaveLength(0);
    expect(snap.orders).toHaveLength(0);
  });

  it("executes BUY orders, updates avg cost accurately, and maintains exact sum-of-rows P&L invariant", () => {
    feed.injectPrice("RELIANCE", 300000); // ₹3,000.00
    const buy1 = store.executeOrder({
      symbol: "RELIANCE",
      side: "BUY",
      qtyInput: "2",
      idempotencyKey: "k-buy-1",
    });
    expect(buy1.ok).toBe(true);

    feed.injectPrice("RELIANCE", 301000); // ₹3,010.00
    const buy2 = store.executeOrder({
      symbol: "RELIANCE",
      side: "BUY",
      qtyInput: 1,
      idempotencyKey: "k-buy-2",
    });
    expect(buy2.ok).toBe(true);

    const rel = store.getHolding("RELIANCE");
    expect(rel).toEqual({
      symbol: "RELIANCE",
      qty: 3,
      totalCostPaise: 901000,
      avgCostPaise: 300333, // 901000 / 3 rounded half away
    });

    feed.injectPrice("INFY", 180000);
    expect(
      store.executeOrder({
        symbol: "INFY",
        side: "BUY",
        qtyInput: "5",
        idempotencyKey: "k-buy-3",
      }).ok
    ).toBe(true);

    // Move live prices and verify exact sum-of-rows invariant
    feed.injectPrice("RELIANCE", 305555);
    feed.injectPrice("INFY", 175123);

    const snap = store.getSnapshot();
    const summary = computePortfolioSummary(snap, feed);
    const rowPnlSum = Object.values(snap.holdings).reduce((acc, holding) => {
      const currentValue = holding.qty * feed.getQuote(holding.symbol).ltpPaise;
      return acc + (currentValue - holding.totalCostPaise);
    }, 0);

    expect(summary.totalPnlPaise).toBe(rowPnlSum);
    expect(summary.totalPnlPaise).toBe(
      summary.totalCurrentValuePaise - summary.totalInvestedPaise
    );
  });

  it("reduces cost basis proportionally on partial SELL and removes holding on full SELL", () => {
    feed.injectPrice("TCS", 100000);
    expect(
      store.executeOrder({
        symbol: "TCS",
        side: "BUY",
        qtyInput: "3",
        idempotencyKey: "tcs-b1",
      }).ok
    ).toBe(true);

    feed.injectPrice("TCS", 110000);
    const partialSell = store.executeOrder({
      symbol: "TCS",
      side: "SELL",
      qtyInput: "1",
      idempotencyKey: "tcs-s1",
    });
    expect(partialSell.ok).toBe(true);

    const afterPartial = store.getHolding("TCS");
    expect(afterPartial).toEqual({
      symbol: "TCS",
      qty: 2,
      totalCostPaise: 200000,
      avgCostPaise: 100000,
    });

    const fullSell = store.executeOrder({
      symbol: "TCS",
      side: "SELL",
      qtyInput: "2",
      idempotencyKey: "tcs-s2",
    });
    expect(fullSell.ok).toBe(true);
    expect(store.getHolding("TCS")).toBeUndefined();
    expect(store.getSnapshot().balancePaise).toBe(
      WALLET_STARTING_BALANCE_PAISE + 30000
    );
  });

  it("prevents duplicate execution via idempotencyKey", () => {
    feed.injectPrice("ITC", 50000);
    const first = store.executeOrder({
      symbol: "ITC",
      side: "BUY",
      qtyInput: "10",
      idempotencyKey: "dup-key",
    });
    const second = store.executeOrder({
      symbol: "ITC",
      side: "BUY",
      qtyInput: "10",
      idempotencyKey: "dup-key",
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.duplicate).toBe(true);
    }
    expect(store.getSnapshot().orders).toHaveLength(1);
    expect(store.getSnapshot().balancePaise).toBe(
      WALLET_STARTING_BALANCE_PAISE - 500000
    );
  });

  it("rejects insufficient balance, overselling, and invalid quantities", () => {
    feed.injectPrice("TCS", 500000); // ₹5,000
    expect(
      store.executeOrder({
        symbol: "TCS",
        side: "BUY",
        qtyInput: "300", // ₹15,00,000 > ₹10,00,000
        idempotencyKey: "too-big",
      }).ok
    ).toBe(false);

    expect(
      store.executeOrder({
        symbol: "TCS",
        side: "SELL",
        qtyInput: "1",
        idempotencyKey: "no-shares",
      }).ok
    ).toBe(false);

    for (const badQty of ["0", "-2", "1.5", "1e2", ""]) {
      expect(
        store.executeOrder({
          symbol: "TCS",
          side: "BUY",
          qtyInput: badQty,
          idempotencyKey: `bad-${badQty}`,
        }).ok
      ).toBe(false);
    }
  });

  it("recovers cleanly from corrupted localStorage", () => {
    window.localStorage.setItem(STORAGE_KEYS.portfolio, "{broken json");
    store.reloadFromStorage();
    expect(store.getSnapshot().balancePaise).toBe(WALLET_STARTING_BALANCE_PAISE);
    expect(store.getSnapshot().orders).toHaveLength(0);
  });
});
