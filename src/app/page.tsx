import Link from "next/link";
import { ArrowLeftRight, ListFilter } from "lucide-react";
import { MarketTable } from "@/components/market/MarketTable";
import { OverviewSummaryBar } from "@/components/market/OverviewSummaryBar";
import { OverviewWatchlistPanel } from "@/components/market/OverviewWatchlistPanel";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[18px] font-semibold leading-6 tracking-[-0.02em] text-fg-primary">
            Market Overview
          </h1>
          <p className="mt-0.5 text-[12px] leading-4 text-fg-muted">
            Live simulated NSE quotes, intraday sparklines, and quick order entry.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/watchlists"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-border-strong bg-surface-2 px-2.5 text-[12px] font-medium text-fg-primary whitespace-nowrap transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <ListFilter className="h-3.5 w-3.5 shrink-0 text-fg-muted" strokeWidth={1.75} aria-hidden="true" />
            <span>Watchlists</span>
          </Link>
          <Link
            href="/trade"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-transparent bg-accent px-2.5 text-[12px] font-medium text-on-accent whitespace-nowrap transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Trade</span>
          </Link>
        </div>
      </div>

      <OverviewSummaryBar />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-start">
        <MarketTable />
        <OverviewWatchlistPanel />
      </div>
    </div>
  );
}
