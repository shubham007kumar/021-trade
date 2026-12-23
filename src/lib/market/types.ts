import type { SymbolCode } from "@/lib/stocks";

export type TickDirection = "up" | "down" | "flat";

export interface CandlePaise {
  /** Unix timestamp in seconds (bucket start). */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockQuote {
  symbol: SymbolCode;
  prevClosePaise: number;
  ltpPaise: number;
  changePaise: number;
  changeBps: number;
  direction: TickDirection;
  lastFlashDirection: "up" | "down" | null;
  seq: number;
  updatedAt: number;
}

export interface FeedStats {
  configuredTps: number;
  actualTps: number;
  fps: number;
  paused: boolean;
  totalTicks: number;
}

export interface TickEvent {
  symbol: SymbolCode;
  prevPricePaise: number;
  nextPricePaise: number;
  timestamp: number;
  timeSec: number;
  volumeDelta: number;
  seq: number;
}

export type RawTickListener = (event: TickEvent) => void;

export const TICK_RATE_PRESETS = [1, 5, 10, 25, 50, 100] as const;
