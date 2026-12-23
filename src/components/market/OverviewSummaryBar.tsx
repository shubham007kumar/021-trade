"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { usePortfolioSummary } from "@/lib/hooks/useStockSlice";
import { formatINR, formatPercentBps, formatSignedINR } from "@/lib/money";
import { cn } from "@/lib/cn";

export function OverviewSummaryBar() {
  const summary = usePortfolioSummary();
  const isUp = summary.totalPnlPaise > 0;
  const isDown = summary.totalPnlPaise < 0;

  const pnlColorClass = isUp
    ? "text-profit"
    : isDown
      ? "text-loss"
      : "text-fg-primary";
  const pnlArrow = isUp ? "▲ " : isDown ? "▼ " : "";
  const positionLabel =
    summary.holdingCount === 1 ? "1 position" : `${summary.holdingCount} positions`;

  return (
    <section
      aria-label="Portfolio summary"
      className="grid grid-cols-2 lg:grid-cols-4 bg-surface-1 border border-border-strong rounded-[8px] divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden"
    >
      {/* Available Cash */}
      <div className="flex flex-col justify-between px-4 py-3 max-lg:border-r max-lg:border-border-subtle">
        <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
          Available Cash
        </span>
        <div className="mt-1 flex items-baseline gap-2 min-w-0">
          <span className="num text-[16px] font-semibold leading-6 tracking-[-0.01em] text-fg-primary truncate">
            {formatINR(summary.balancePaise)}
          </span>
        </div>
        <span className="mt-0.5 text-[11px] leading-4 text-fg-muted">
          Paper wallet balance
        </span>
      </div>

      {/* Total Invested */}
      <div className="flex flex-col justify-between px-4 py-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
          Total Invested
        </span>
        <div className="mt-1 flex items-baseline gap-2 min-w-0">
          <span className="num text-[16px] font-semibold leading-6 tracking-[-0.01em] text-fg-primary truncate">
            {formatINR(summary.totalInvestedPaise)}
          </span>
        </div>
        <span className="mt-0.5 text-[11px] leading-4 text-fg-muted">
          {summary.holdingCount > 0 ? positionLabel : "No open positions"}
        </span>
      </div>

      {/* Current Value */}
      <Link
        href="/holdings"
        className={cn(
          "group flex flex-col justify-between px-4 py-3 transition-colors hover:bg-surface-2/70",
          "max-lg:border-r max-lg:border-b-0 max-lg:border-border-subtle",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
            Current Value
          </span>
          <ArrowUpRight
            className="h-3.5 w-3.5 text-fg-muted transition-colors group-hover:text-accent-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
        <div className="mt-1 flex items-baseline gap-2 min-w-0">
          <span className="num text-[16px] font-semibold leading-6 tracking-[-0.01em] text-fg-primary truncate">
            {formatINR(summary.totalCurrentValuePaise)}
          </span>
        </div>
        <span className="mt-0.5 text-[11px] leading-4 text-fg-muted group-hover:text-fg-secondary">
          View holdings
        </span>
      </Link>

      {/* Total P&L */}
      <Link
        href="/holdings"
        className={cn(
          "group flex flex-col justify-between px-4 py-3 transition-colors hover:bg-surface-2/70",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
            Total P&amp;L
          </span>
          <ArrowUpRight
            className="h-3.5 w-3.5 text-fg-muted transition-colors group-hover:text-accent-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <span
            className={cn(
              "num text-[16px] font-semibold leading-6 tracking-[-0.01em] whitespace-nowrap",
              pnlColorClass
            )}
          >
            {pnlArrow}
            {formatSignedINR(summary.totalPnlPaise)}
          </span>
          <span
            className={cn(
              "num text-[12px] font-medium leading-4 whitespace-nowrap",
              isUp ? "text-profit" : isDown ? "text-loss" : "text-fg-muted"
            )}
          >
            ({formatPercentBps(summary.totalPnlBps, { signed: true })})
          </span>
        </div>
        <span className="mt-0.5 text-[11px] leading-4 text-fg-muted group-hover:text-fg-secondary">
          Unrealized return
        </span>
      </Link>
    </section>
  );
}
