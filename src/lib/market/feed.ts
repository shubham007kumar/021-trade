import { calcPercentBps } from "@/lib/money";
import { RingBuffer } from "@/lib/ringBuffer";
import { STOCK_MAP, STOCK_SYMBOLS, type StockMeta, type SymbolCode } from "@/lib/stocks";
import {
  DEFAULT_HISTORY_BARS,
  DEFAULT_SSR_END_TIME_SEC,
  SPARKLINE_POINT_COUNT,
  clampPricePaise,
  createMulberry32,
  generateInitialHistory,
} from "@/lib/market/seedHistory";
import type {
  CandlePaise,
  FeedStats,
  RawTickListener,
  StockQuote,
  TickDirection,
  TickEvent,
} from "@/lib/market/types";

const MAX_CANDLES_1M = 360;
const DEFAULT_TPS = 10;
const MIN_TPS = 1;
const MAX_TPS = 200;
const MAX_CATCHUP_TICKS = 60;
const TICK_TIMER_INTERVAL_MS = 20;

interface SymbolState {
  meta: StockMeta;
  quote: StockQuote;
  candles: RingBuffer<CandlePaise>;
  sparkline: RingBuffer<number>;
  seq: number;
}

function deriveDirection(changePaise: number): TickDirection {
  if (changePaise > 0) return "up";
  if (changePaise < 0) return "down";
  return "flat";
}

function buildQuote(
  meta: StockMeta,
  ltpPaise: number,
  lastFlashDirection: "up" | "down" | null,
  seq: number,
  updatedAt: number
): StockQuote {
  const changePaise = ltpPaise - meta.prevClosePaise;
  const changeBps = calcPercentBps(changePaise, meta.prevClosePaise);
  return {
    symbol: meta.symbol,
    prevClosePaise: meta.prevClosePaise,
    ltpPaise,
    changePaise,
    changeBps,
    direction: deriveDirection(changePaise),
    lastFlashDirection,
    seq,
    updatedAt,
  };
}

export class MarketFeed {
  private readonly states = new Map<SymbolCode, SymbolState>();
  private readonly symbolListeners = new Map<SymbolCode, Set<() => void>>();
  private readonly anySymbolListeners = new Set<() => void>();
  private readonly rawTickListeners = new Set<RawTickListener>();
  private readonly statsListeners = new Set<() => void>();
  private readonly dirtySymbols = new Set<SymbolCode>();

  private readonly rng: () => number;
  private symbolCursor = 0;

  private configuredTps = DEFAULT_TPS;
  private paused = false;
  private totalTicks = 0;
  private actualTps = 0;
  private fps = 60;

  private statsSnapshot: FeedStats;
  private started = false;
  private tickTimerId: ReturnType<typeof setInterval> | null = null;
  private rafId: number | null = null;
  private statsTimerId: ReturnType<typeof setInterval> | null = null;
  private visibilityListener: (() => void) | null = null;

  private lastTickLoopMs = 0;
  private tickAccumulator = 0;
  private ticksInWindow = 0;
  private framesInWindow = 0;
  private lastStatsSampleMs = 0;
  private hiddenAtMs: number | null = null;

  constructor(options?: { seed?: number; endTimeSec?: number; initialTps?: number }) {
    this.rng = createMulberry32(options?.seed ?? 21021);
    const endTimeSec = options?.endTimeSec ?? DEFAULT_SSR_END_TIME_SEC;
    if (options?.initialTps !== undefined) {
      this.configuredTps = Math.max(MIN_TPS, Math.min(MAX_TPS, Math.round(options.initialTps)));
    }

    for (const symbol of STOCK_SYMBOLS) {
      const meta = STOCK_MAP[symbol];
      const history = generateInitialHistory(meta, endTimeSec, DEFAULT_HISTORY_BARS);
      const candles = new RingBuffer<CandlePaise>(MAX_CANDLES_1M);
      for (const candle of history.candles) {
        candles.push(candle);
      }

      const sparkline = new RingBuffer<number>(SPARKLINE_POINT_COUNT);
      for (const point of history.sparkline) {
        sparkline.push(point);
      }

      const quote = buildQuote(
        meta,
        history.lastPricePaise,
        null,
        0,
        endTimeSec * 1000
      );

      this.states.set(symbol, {
        meta,
        quote,
        candles,
        sparkline,
        seq: 0,
      });
    }

    this.statsSnapshot = this.buildStatsSnapshot();
  }

  private buildStatsSnapshot(): FeedStats {
    return {
      configuredTps: this.configuredTps,
      actualTps: this.paused ? 0 : this.actualTps,
      fps: this.fps,
      paused: this.paused,
      totalTicks: this.totalTicks,
    };
  }

  private emitStats(): void {
    this.statsSnapshot = this.buildStatsSnapshot();
    for (const listener of this.statsListeners) {
      listener();
    }
  }

  private getState(symbol: SymbolCode): SymbolState {
    const state = this.states.get(symbol);
    if (!state) {
      throw new Error(`Unknown stock symbol: ${symbol}`);
    }
    return state;
  }

  ensureStarted(): void {
    if (typeof window === "undefined" || this.started) return;
    this.started = true;

    const now = performance.now();
    this.lastTickLoopMs = now;
    this.lastStatsSampleMs = now;
    this.tickAccumulator = 0;
    this.ticksInWindow = 0;
    this.framesInWindow = 0;

    this.tickTimerId = setInterval(this.onTickInterval, TICK_TIMER_INTERVAL_MS);
    this.statsTimerId = setInterval(this.onStatsInterval, 1000);
    this.rafId = window.requestAnimationFrame(this.onAnimationFrame);

    this.visibilityListener = () => {
      if (document.hidden) {
        this.hiddenAtMs = Date.now();
      } else if (this.hiddenAtMs !== null) {
        const elapsed = Math.max(0, Date.now() - this.hiddenAtMs);
        this.hiddenAtMs = null;
        this.lastTickLoopMs = performance.now();
        this.tickAccumulator = 0;
        if (!this.paused && elapsed > 200) {
          this.handleVisibilityCatchUp(elapsed);
        }
      }
    };
    document.addEventListener("visibilitychange", this.visibilityListener);
  }

  stop(): void {
    if (this.tickTimerId !== null) {
      clearInterval(this.tickTimerId);
      this.tickTimerId = null;
    }
    if (this.statsTimerId !== null) {
      clearInterval(this.statsTimerId);
      this.statsTimerId = null;
    }
    if (this.rafId !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.visibilityListener !== null && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityListener);
      this.visibilityListener = null;
    }
    this.started = false;
  }

  private readonly onTickInterval = (): void => {
    const nowPerf = performance.now();
    const elapsedMs = Math.max(0, Math.min(250, nowPerf - this.lastTickLoopMs));
    this.lastTickLoopMs = nowPerf;

    if (this.paused) {
      this.tickAccumulator = 0;
      return;
    }

    this.tickAccumulator += (elapsedMs * this.configuredTps) / 1000;
    const ticksToRun = Math.min(20, Math.floor(this.tickAccumulator));
    if (ticksToRun <= 0) return;

    this.tickAccumulator -= ticksToRun;
    const nowMs = Date.now();
    for (let i = 0; i < ticksToRun; i += 1) {
      this.generateRandomTick(nowMs);
    }
  };

  private readonly onAnimationFrame = (): void => {
    this.framesInWindow += 1;
    if (this.dirtySymbols.size > 0) {
      this.flushDirty();
    }
    if (this.started && typeof window !== "undefined") {
      this.rafId = window.requestAnimationFrame(this.onAnimationFrame);
    }
  };

  private readonly onStatsInterval = (): void => {
    const nowPerf = performance.now();
    const elapsedSec = Math.max(0.25, (nowPerf - this.lastStatsSampleMs) / 1000);
    this.lastStatsSampleMs = nowPerf;

    this.actualTps = this.paused ? 0 : Math.round(this.ticksInWindow / elapsedSec);
    this.fps = Math.round(this.framesInWindow / elapsedSec);
    this.ticksInWindow = 0;
    this.framesInWindow = 0;
    this.emitStats();
  };

  private nextSymbol(): SymbolCode {
    const symbol = STOCK_SYMBOLS[this.symbolCursor % STOCK_SYMBOLS.length];
    this.symbolCursor = (this.symbolCursor + 1) % STOCK_SYMBOLS.length;
    return symbol;
  }

  private generateRandomTick(timestampMs: number): TickEvent {
    const symbol = this.nextSymbol();
    const state = this.getState(symbol);
    const prevPrice = state.quote.ltpPaise;
    const { prevClosePaise, volatilityBps } = state.meta;

    // Slight mean reversion around prevClose + crisp intraday step
    const stepBase = Math.max(5, Math.round((prevPrice * volatilityBps) / 10000));
    const rand = this.rng() - 0.5;
    const directional = rand >= 0 ? Math.max(1, Math.round(rand * 2 * stepBase)) : Math.min(-1, Math.round(rand * 2 * stepBase));
    const pull = Math.round((prevClosePaise - prevPrice) * 0.008);
    let nextPrice = clampPricePaise(prevPrice + directional + pull, prevClosePaise);
    if (nextPrice === prevPrice) {
      nextPrice = clampPricePaise(prevPrice + (this.rng() >= 0.5 ? 5 : -5), prevClosePaise);
    }

    const volumeDelta = 25 + Math.floor(this.rng() * 350);
    return this.applyTick(symbol, nextPrice, timestampMs, volumeDelta, false);
  }

  private applyTick(
    symbol: SymbolCode,
    nextPricePaise: number,
    timestampMs: number,
    volumeDelta: number,
    flushImmediately: boolean
  ): TickEvent {
    const state = this.getState(symbol);
    const prevPricePaise = state.quote.ltpPaise;
    const safePrice = Math.max(1, Math.round(nextPricePaise));

    state.seq += 1;
    this.totalTicks += 1;
    this.ticksInWindow += 1;

    const lastCandle = state.candles.last();
    const rawBucket = Math.floor(timestampMs / 60000) * 60;
    const timeSec = lastCandle ? Math.max(lastCandle.time, rawBucket) : rawBucket;

    if (!lastCandle || timeSec > lastCandle.time) {
      state.candles.push({
        time: timeSec,
        open: prevPricePaise,
        high: Math.max(prevPricePaise, safePrice),
        low: Math.min(prevPricePaise, safePrice),
        close: safePrice,
        volume: Math.max(0, volumeDelta),
      });
    } else {
      state.candles.replaceLast({
        time: lastCandle.time,
        open: lastCandle.open,
        high: Math.max(lastCandle.high, safePrice),
        low: Math.min(lastCandle.low, safePrice),
        close: safePrice,
        volume: lastCandle.volume + Math.max(0, volumeDelta),
      });
    }

    state.sparkline.push(safePrice);

    const flashDirection: "up" | "down" | null =
      safePrice > prevPricePaise
        ? "up"
        : safePrice < prevPricePaise
          ? "down"
          : state.quote.lastFlashDirection;

    state.quote = buildQuote(
      state.meta,
      safePrice,
      flashDirection,
      state.seq,
      timestampMs
    );

    const event: TickEvent = {
      symbol,
      prevPricePaise,
      nextPricePaise: safePrice,
      timestamp: timestampMs,
      timeSec,
      volumeDelta: Math.max(0, volumeDelta),
      seq: state.seq,
    };

    // Synchronous raw tick hooks run BEFORE rAF coalescing so alerts never miss intra-frame crossings
    for (const listener of this.rawTickListeners) {
      listener(event);
    }

    this.dirtySymbols.add(symbol);
    if (flushImmediately) {
      this.flushDirty();
    }

    return event;
  }

  flushDirty(): void {
    if (this.dirtySymbols.size === 0) return;
    const symbolsToNotify = Array.from(this.dirtySymbols);
    this.dirtySymbols.clear();

    for (const symbol of symbolsToNotify) {
      const listeners = this.symbolListeners.get(symbol);
      if (listeners) {
        for (const listener of listeners) {
          listener();
        }
      }
    }

    for (const listener of this.anySymbolListeners) {
      listener();
    }
  }

  getQuote(symbol: SymbolCode): StockQuote {
    return this.getState(symbol).quote;
  }

  getCandles1m(symbol: SymbolCode): CandlePaise[] {
    return this.getState(symbol).candles.toArray();
  }

  getCandles5m(symbol: SymbolCode): CandlePaise[] {
    const candles1m = this.getState(symbol).candles.toArray();
    if (candles1m.length === 0) return [];

    const aggregated: CandlePaise[] = [];
    for (const bar of candles1m) {
      const bucket = Math.floor(bar.time / 300) * 300;
      const last = aggregated[aggregated.length - 1];
      if (!last || last.time < bucket) {
        aggregated.push({
          time: bucket,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
          volume: bar.volume,
        });
      } else {
        last.high = Math.max(last.high, bar.high);
        last.low = Math.min(last.low, bar.low);
        last.close = bar.close;
        last.volume += bar.volume;
      }
    }
    return aggregated;
  }

  getSparkline(symbol: SymbolCode): {
    points: number[];
    prevClosePaise: number;
    direction: TickDirection;
  } {
    const state = this.getState(symbol);
    return {
      points: state.sparkline.toArray(),
      prevClosePaise: state.meta.prevClosePaise,
      direction: state.quote.direction,
    };
  }

  subscribeSymbol(symbol: SymbolCode, listener: () => void): () => void {
    let listeners = this.symbolListeners.get(symbol);
    if (!listeners) {
      listeners = new Set<() => void>();
      this.symbolListeners.set(symbol, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners?.delete(listener);
    };
  }

  subscribeAnySymbol(listener: () => void): () => void {
    this.anySymbolListeners.add(listener);
    return () => {
      this.anySymbolListeners.delete(listener);
    };
  }

  onRawTick(listener: RawTickListener): () => void {
    this.rawTickListeners.add(listener);
    return () => {
      this.rawTickListeners.delete(listener);
    };
  }

  subscribeStats(listener: () => void): () => void {
    this.statsListeners.add(listener);
    return () => {
      this.statsListeners.delete(listener);
    };
  }

  getStats(): FeedStats {
    return this.statsSnapshot;
  }

  setTickRate(tps: number): void {
    const clamped = Math.max(MIN_TPS, Math.min(MAX_TPS, Math.round(tps)));
    if (clamped === this.configuredTps) return;
    this.configuredTps = clamped;
    this.emitStats();
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) {
      this.tickAccumulator = 0;
      this.ticksInWindow = 0;
      this.actualTps = 0;
    } else if (typeof performance !== "undefined") {
      this.lastTickLoopMs = performance.now();
    }
    this.emitStats();
  }

  stepOnce(): TickEvent {
    const event = this.generateRandomTick(Date.now());
    this.flushDirty();
    this.emitStats();
    return event;
  }

  injectPrice(
    symbol: SymbolCode,
    pricePaise: number,
    options?: { flush?: boolean; timestampMs?: number }
  ): TickEvent {
    const flush = options?.flush ?? true;
    const timestampMs = options?.timestampMs ?? Date.now();
    return this.applyTick(symbol, pricePaise, timestampMs, 100, flush);
  }

  handleVisibilityCatchUp(elapsedMs: number): void {
    const rawTicks = Math.floor((Math.max(0, elapsedMs) / 1000) * this.configuredTps);
    const steps = Math.min(MAX_CATCHUP_TICKS, Math.max(0, rawTicks));
    if (steps === 0) return;

    const nowMs = Date.now();
    for (let i = 0; i < steps; i += 1) {
      this.generateRandomTick(nowMs);
    }
    this.flushDirty();
    this.emitStats();
  }
}

export const marketFeed = new MarketFeed();
