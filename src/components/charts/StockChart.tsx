"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Bell, CandlestickChart, LineChart, Target } from "lucide-react";
import type {
  ChartMode,
  ChartTimeframe,
} from "@/components/charts/StockChartCanvas";
import { LiveChangeCell, LiveLtpCell } from "@/components/market/LivePriceCell";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useAlerts, useHolding } from "@/lib/hooks/useStockSlice";
import { formatINR } from "@/lib/money";
import { STOCK_MAP, type SymbolCode } from "@/lib/stocks";

function ChartSkeleton() {
  return (
    <div className="flex flex-col">
      <div className="flex h-8 items-center gap-3 border-b border-border-subtle px-4">
        <div className="h-3.5 w-12 animate-pulse rounded-[4px] bg-surface-2" />
        <div className="h-3.5 w-20 animate-pulse rounded-[4px] bg-surface-2" />
        <div className="h-3.5 w-28 animate-pulse rounded-[4px] bg-surface-2" />
      </div>
      <div className="flex h-[340px] w-full items-center justify-center bg-surface-1">
        <span className="text-[12px] text-fg-muted">Loading chart…</span>
      </div>
    </div>
  );
}

const StockChartCanvas = dynamic(
  () => import("@/components/charts/StockChartCanvas"),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  }
);

export interface StockChartProps {
  symbol: SymbolCode;
}

export function StockChart({ symbol }: StockChartProps) {
  const [mode, setMode] = useState<ChartMode>("baseline");
  const [timeframe, setTimeframe] = useState<ChartTimeframe>("1m");

  const hydrated = useHydrated();
  const holding = useHolding(symbol);
  const alerts = useAlerts();
  const meta = STOCK_MAP[symbol];

  const avgCostPaise = hydrated ? holding?.avgCostPaise : undefined;

  const activeAlertPricesPaise = useMemo(() => {
    if (!hydrated) return [];
    return alerts
      .filter((alert) => alert.symbol === symbol && alert.status === "active")
      .map((alert) => alert.targetPaise);
  }, [alerts, hydrated, symbol]);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.02em] text-fg-primary">
              {meta.symbol}
            </h2>
            <Badge variant="neutral">{meta.sector}</Badge>
          </div>
          <p className="truncate text-[12px] leading-4 text-fg-muted">
            {meta.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col items-end">
            <LiveLtpCell
              symbol={symbol}
              className="px-1.5 py-0 text-[18px] font-semibold leading-6 tracking-[-0.02em]"
            />
            <LiveChangeCell symbol={symbol} className="text-[12px]" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-surface-1 px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Chart mode"
            className="inline-flex rounded-[6px] border border-border-subtle bg-surface-2 p-0.5"
          >
            <button
              type="button"
              onClick={() => setMode("baseline")}
              aria-pressed={mode === "baseline"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[12px] font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                mode === "baseline"
                  ? "bg-surface-1 text-fg-primary"
                  : "text-fg-secondary hover:text-fg-primary"
              )}
            >
              <LineChart
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Baseline</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("candles")}
              aria-pressed={mode === "candles"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[12px] font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                mode === "candles"
                  ? "bg-surface-1 text-fg-primary"
                  : "text-fg-secondary hover:text-fg-primary"
              )}
            >
              <CandlestickChart
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Candles</span>
            </button>
          </div>

          {mode === "candles" ? (
            <div
              role="group"
              aria-label="Candle timeframe"
              className="inline-flex items-center gap-1"
            >
              {(["1m", "5m"] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  aria-pressed={timeframe === tf}
                  className={cn(
                    "num cursor-pointer rounded-[6px] border px-2 py-1 text-[11px] font-semibold transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                    timeframe === tf
                      ? "border-accent/40 bg-accent-soft text-accent-text"
                      : "border-border-subtle bg-surface-2 text-fg-secondary hover:text-fg-primary"
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="num text-fg-muted">
            Prev Close {formatINR(meta.prevClosePaise)}
          </span>
          {typeof avgCostPaise === "number" && avgCostPaise > 0 ? (
            <Badge variant="info" className="num">
              <Target
                className="h-3 w-3 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              Avg {formatINR(avgCostPaise)}
            </Badge>
          ) : null}
          {activeAlertPricesPaise.length > 0 ? (
            <Badge variant="warning" className="num">
              <Bell
                className="h-3 w-3 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {activeAlertPricesPaise.length}{" "}
              {activeAlertPricesPaise.length === 1 ? "Alert" : "Alerts"}
            </Badge>
          ) : null}
        </div>
      </div>

      <StockChartCanvas
        symbol={symbol}
        mode={mode}
        timeframe={timeframe}
        avgCostPaise={avgCostPaise}
        activeAlertPricesPaise={activeAlertPricesPaise}
      />
    </Card>
  );
}
