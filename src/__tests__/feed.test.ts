import { describe, expect, it, vi } from "vitest";
import { MarketFeed } from "@/lib/market/feed";
import { RingBuffer } from "@/lib/ringBuffer";
import { STOCK_MAP, STOCK_SYMBOLS } from "@/lib/stocks";

describe("RingBuffer", () => {
  it("keeps bounded capacity and overwrites oldest items in FIFO order", () => {
    const rb = new RingBuffer<number>(3);
    rb.push(1);
    rb.push(2);
    rb.push(3);
    expect(rb.toArray()).toEqual([1, 2, 3]);
    rb.push(4);
    expect(rb.length).toBe(3);
    expect(rb.toArray()).toEqual([2, 3, 4]);
    rb.replaceLast(99);
    expect(rb.last()).toBe(99);
    expect(rb.toArray()).toEqual([2, 3, 99]);
    rb.clear();
    expect(rb.length).toBe(0);
    expect(rb.last()).toBeUndefined();
  });
});

describe("MarketFeed", () => {
  it("returns stable cached quote snapshots anchored to startPricePaise", () => {
    const feed = new MarketFeed({ seed: 42 });
    const first = feed.getQuote("RELIANCE");
    const second = feed.getQuote("RELIANCE");
    expect(first).toBe(second);
    expect(first.ltpPaise).toBe(STOCK_MAP.RELIANCE.startPricePaise);
    expect(first.prevClosePaise).toBe(STOCK_MAP.RELIANCE.prevClosePaise);
    expect(first.seq).toBe(0);
  });

  it("maintains strictly increasing OHLC timestamps for 1m and 5m series", () => {
    const feed = new MarketFeed({ seed: 99 });
    const baseMs = 1_766_500_000_000;
    feed.injectPrice("TCS", 412500, { timestampMs: baseMs });
    feed.injectPrice("TCS", 412800, { timestampMs: baseMs + 10_000 });
    feed.injectPrice("TCS", 412200, { timestampMs: baseMs + 65_000 });
    feed.injectPrice("TCS", 413100, { timestampMs: baseMs + 310_000 });

    const bars1m = feed.getCandles1m("TCS");
    expect(bars1m.length).toBeGreaterThanOrEqual(180);
    for (let i = 1; i < bars1m.length; i += 1) {
      expect(bars1m[i].time).toBeGreaterThan(bars1m[i - 1].time);
      expect(bars1m[i].high).toBeGreaterThanOrEqual(Math.max(bars1m[i].open, bars1m[i].close));
      expect(bars1m[i].low).toBeLessThanOrEqual(Math.min(bars1m[i].open, bars1m[i].close));
    }

    const bars5m = feed.getCandles5m("TCS");
    for (let i = 1; i < bars5m.length; i += 1) {
      expect(bars5m[i].time).toBeGreaterThan(bars5m[i - 1].time);
      expect(bars5m[i].time % 300).toBe(0);
    }
  });

  it("fires synchronous raw tick listeners immediately even before rAF flush", () => {
    const feed = new MarketFeed({ seed: 1 });
    const rawEvents: number[] = [];
    const uiListener = vi.fn();

    feed.onRawTick((event) => {
      rawEvents.push(event.nextPricePaise);
    });
    feed.subscribeSymbol("INFY", uiListener);

    feed.injectPrice("INFY", 185000, { flush: false });
    feed.injectPrice("INFY", 184000, { flush: false });

    expect(rawEvents).toEqual([185000, 184000]);
    expect(uiListener).not.toHaveBeenCalled();

    feed.flushDirty();
    expect(uiListener).toHaveBeenCalledTimes(1);
  });

  it("clamps tick rate to 1..200 and supports pause / stepOnce", () => {
    const feed = new MarketFeed({ seed: 7 });
    feed.setTickRate(500);
    expect(feed.getStats().configuredTps).toBe(200);
    feed.setTickRate(0);
    expect(feed.getStats().configuredTps).toBe(1);

    feed.setPaused(true);
    expect(feed.getStats().paused).toBe(true);
    const before = feed.getStats().totalTicks;
    feed.stepOnce();
    expect(feed.getStats().totalTicks).toBe(before + 1);
  });

  it("bounds visibility catch-up to at most 60 ticks and keeps prices within ±20% circuit limits", () => {
    const feed = new MarketFeed({ seed: 123, initialTps: 100 });
    feed.handleVisibilityCatchUp(60_000);
    expect(feed.getStats().totalTicks).toBe(60);

    for (const symbol of STOCK_SYMBOLS) {
      const q = feed.getQuote(symbol);
      expect(q.ltpPaise).toBeGreaterThanOrEqual(Math.round(q.prevClosePaise * 0.8));
      expect(q.ltpPaise).toBeLessThanOrEqual(Math.round(q.prevClosePaise * 1.2));
    }
  });
});
