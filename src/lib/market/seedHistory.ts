import type { StockMeta } from "@/lib/stocks";
import type { CandlePaise } from "@/lib/market/types";

export const DEFAULT_HISTORY_BARS = 180;
export const SPARKLINE_POINT_COUNT = 90;
/** Deterministic minute-aligned timestamp for SSR initial seed reproducibility. */
export const DEFAULT_SSR_END_TIME_SEC = 1_766_480_400;

function hashSymbol(symbol: string): number {
  let hash = 2166136261;
  for (let i = 0; i < symbol.length; i += 1) {
    hash ^= symbol.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clampPricePaise(pricePaise: number, prevClosePaise: number): number {
  const minPrice = Math.max(100, Math.round(prevClosePaise * 0.8));
  const maxPrice = Math.max(minPrice + 100, Math.round(prevClosePaise * 1.2));
  const rounded = Math.round(pricePaise);
  if (rounded < minPrice) return minPrice;
  if (rounded > maxPrice) return maxPrice;
  return rounded;
}

export interface InitialHistory {
  candles: CandlePaise[];
  sparkline: number[];
  lastPricePaise: number;
}

/**
 * Generates deterministic 1-minute OHLC bars ending at the given minute bucket
 * and anchored so the final close equals `meta.startPricePaise`.
 */
export function generateInitialHistory(
  meta: StockMeta,
  endTimeSec: number,
  bars: number = DEFAULT_HISTORY_BARS
): InitialHistory {
  const barCount = Math.max(1, Math.floor(bars));
  const alignedEnd = Math.floor(endTimeSec / 60) * 60;
  const startTime = alignedEnd - (barCount - 1) * 60;
  const rng = createMulberry32(hashSymbol(meta.symbol));

  const closes: number[] = new Array(barCount);
  let price = meta.prevClosePaise;

  // Generate gently mean-reverting random walk around prevClosePaise
  for (let i = 0; i < barCount; i += 1) {
    const shock = (rng() - 0.5) * 2;
    const volPaise = Math.max(5, Math.round((price * meta.volatilityBps) / 10000));
    const pull = Math.round((meta.prevClosePaise - price) * 0.04);
    const delta = Math.round(shock * volPaise * 1.8) + pull;
    price = clampPricePaise(price + delta, meta.prevClosePaise);
    closes[i] = price;
  }

  // Smoothly blend the final 24 bars toward meta.startPricePaise so the chart ends seamlessly
  const drift = meta.startPricePaise - closes[barCount - 1];
  const blendWindow = Math.min(24, barCount);
  for (let i = 0; i < blendWindow; i += 1) {
    const idx = barCount - blendWindow + i;
    const weight = (i + 1) / blendWindow;
    closes[idx] = clampPricePaise(
      closes[idx] + Math.round(drift * weight),
      meta.prevClosePaise
    );
  }
  closes[barCount - 1] = meta.startPricePaise;

  const candles: CandlePaise[] = new Array(barCount);
  let prevClose = meta.prevClosePaise;

  for (let i = 0; i < barCount; i += 1) {
    const open = i === 0 ? closes[0] : prevClose;
    const close = closes[i];
    const wickScale = Math.max(
      5,
      Math.round((close * meta.volatilityBps) / 10000)
    );
    const highWick = Math.round(rng() * wickScale * 1.2);
    const lowWick = Math.round(rng() * wickScale * 1.2);
    const high = Math.max(open, close) + highWick;
    const low = Math.max(100, Math.min(open, close) - lowWick);
    const volume = 1200 + Math.round(rng() * 4800);

    candles[i] = {
      time: startTime + i * 60,
      open,
      high,
      low,
      close,
      volume,
    };
    prevClose = close;
  }

  const sparklineStart = Math.max(0, barCount - SPARKLINE_POINT_COUNT);
  const sparkline = candles.slice(sparklineStart).map((candle) => candle.close);

  return {
    candles,
    sparkline,
    lastPricePaise: meta.startPricePaise,
  };
}
