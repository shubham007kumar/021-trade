"use client";

import { useHydrated } from "@/lib/hooks/useHydrated";
import { usePortfolioSummary } from "@/lib/hooks/useStockSlice";
import { formatINR, formatPercentBps, formatSignedINR } from "@/lib/money";
import { cn } from "@/lib/cn";

export function HoldingsSummary() {
  const summary = usePortfolioSummary();
  const hydrated = useHydrated();

  const isProfit = summary.totalPnlPaise > 0;
  const isLoss = summary.totalPnlPaise < 0;
  const pnlColorClass = isProfit
    ? "text-profit"
    : isLoss
      ? "text-loss"
      : "text-fg-primary";
  const pnlGlyph = isProfit ? "▲" : isLoss ? "▼" : null;
  const positionLabel =
    summary.holdingCount === 0
      ? "No open positions"
      : summary.holdingCount === 1
        ? "1 open position"
        : `${summary.holdingCount} open positions`;

  return (
    <section
      aria-label="Portfolio summary"
      className="overflow-hidden rounded-[8px] border border-border-strong bg-border-subtle"
    >
      <div className="grid grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-surface-1 px-4 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
            Total Invested
          </div>
          {hydrated ? (
            <>
              <div className="num mt-1.5 text-[20px] font-semibold leading-6 tracking-[-0.02em] text-fg-primary">
                {formatINR(summary.totalInvestedPaise)}
              </div>
              <div className="mt-1 text-[12px] leading-4 text-fg-muted">
                {positionLabel}
              </div>
            </>
          ) : (
            <>
              <div
                aria-hidden="true"
                className="mt-1.5 h-6 w-32 animate-pulse rounded-[4px] bg-surface-2"
              />
              <div
                aria-hidden="true"
                className="mt-1 h-4 w-24 animate-pulse rounded-[4px] bg-surface-2"
              />
            </>
          )}
        </div>

        <div className="bg-surface-1 px-4 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
            Current Value
          </div>
          {hydrated ? (
            <>
              <div className="num mt-1.5 text-[20px] font-semibold leading-6 tracking-[-0.02em] text-fg-primary">
                {formatINR(summary.totalCurrentValuePaise)}
              </div>
              <div className="mt-1 text-[12px] leading-4 text-fg-muted">
                Live mark-to-market
              </div>
            </>
          ) : (
            <>
              <div
                aria-hidden="true"
                className="mt-1.5 h-6 w-32 animate-pulse rounded-[4px] bg-surface-2"
              />
              <div
                aria-hidden="true"
                className="mt-1 h-4 w-28 animate-pulse rounded-[4px] bg-surface-2"
              />
            </>
          )}
        </div>

        <div className="bg-surface-1 px-4 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
            Total P&amp;L
          </div>
          {hydrated ? (
            <>
              <div
                className={cn(
                  "num mt-1.5 flex items-baseline gap-1.5 text-[20px] font-semibold leading-6 tracking-[-0.02em]",
                  pnlColorClass
                )}
              >
                {pnlGlyph ? (
                  <span aria-hidden="true" className="text-[12px] leading-none">
                    {pnlGlyph}
                  </span>
                ) : null}
                <span>{formatSignedINR(summary.totalPnlPaise)}</span>
              </div>
              <div
                className={cn(
                  "num mt-1 text-[12px] font-medium leading-4",
                  summary.totalPnlPaise === 0 ? "text-fg-muted" : pnlColorClass
                )}
              >
                {formatPercentBps(summary.totalPnlBps, { signed: true })} overall
              </div>
            </>
          ) : (
            <>
              <div
                aria-hidden="true"
                className="mt-1.5 h-6 w-28 animate-pulse rounded-[4px] bg-surface-2"
              />
              <div
                aria-hidden="true"
                className="mt-1 h-4 w-20 animate-pulse rounded-[4px] bg-surface-2"
              />
            </>
          )}
        </div>

        <div className="bg-surface-1 px-4 py-3.5">
          <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
            Available Cash
          </div>
          {hydrated ? (
            <>
              <div className="num mt-1.5 text-[20px] font-semibold leading-6 tracking-[-0.02em] text-fg-primary">
                {formatINR(summary.balancePaise)}
              </div>
              <div className="mt-1 text-[12px] leading-4 text-fg-muted">
                Simulated wallet balance
              </div>
            </>
          ) : (
            <>
              <div
                aria-hidden="true"
                className="mt-1.5 h-6 w-32 animate-pulse rounded-[4px] bg-surface-2"
              />
              <div
                aria-hidden="true"
                className="mt-1 h-4 w-32 animate-pulse rounded-[4px] bg-surface-2"
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
