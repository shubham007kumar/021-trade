"use client";

import { memo } from "react";
import Link from "next/link";
import { ArrowRight, ListFilter } from "lucide-react";
import { LiveChangeCell, LiveLtpCell } from "@/components/market/LivePriceCell";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";
import { useWatchlists } from "@/lib/hooks/useStockSlice";
import { STOCK_MAP, type SymbolCode } from "@/lib/stocks";
import { watchlistStore } from "@/lib/store/watchlistStore";

const WatchlistQuickRow = memo(function WatchlistQuickRow({
  symbol,
}: {
  symbol: SymbolCode;
}) {
  const stock = STOCK_MAP[symbol];

  return (
    <li>
      <Link
        href={`/trade?symbol=${symbol}`}
        className={cn(
          "flex items-center justify-between gap-2 px-3 py-2 transition-colors hover:bg-surface-2/80",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
        )}
      >
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[13px] font-semibold leading-[18px] text-fg-primary">
            {symbol}
          </span>
          <span className="truncate text-[11px] leading-[14px] text-fg-muted">
            {stock.sector}
          </span>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <LiveLtpCell
            symbol={symbol}
            className="px-1 py-0 text-[12px] leading-[16px]"
          />
          <LiveChangeCell
            symbol={symbol}
            showAmount={false}
            showPercent
            className="text-[11px] leading-[14px]"
          />
        </div>
      </Link>
    </li>
  );
});

WatchlistQuickRow.displayName = "WatchlistQuickRow";

export function OverviewWatchlistPanel() {
  const { watchlists, activeWatchlistId } = useWatchlists();
  const activeWatchlist =
    watchlists.find((wl) => wl.id === activeWatchlistId) ?? watchlists[0] ?? null;

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <ListFilter
            className="h-4 w-4 shrink-0 text-accent-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <CardTitle className="truncate">Watchlist</CardTitle>
        </div>
        {activeWatchlist ? (
          <Badge variant="neutral" className="num">
            {activeWatchlist.symbols.length}
          </Badge>
        ) : null}
      </CardHeader>

      {watchlists.length > 0 ? (
        <div
          role="tablist"
          aria-label="Watchlists"
          className="flex items-center gap-1 overflow-x-auto border-b border-border-subtle bg-surface-2/40 px-2 py-1.5"
        >
          {watchlists.map((wl) => {
            const isActive = activeWatchlist?.id === wl.id;
            return (
              <button
                key={wl.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => watchlistStore.setActiveWatchlist(wl.id)}
                className={cn(
                  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                  isActive
                    ? "bg-accent-soft text-accent-text"
                    : "text-fg-secondary hover:bg-surface-2 hover:text-fg-primary"
                )}
              >
                <span>{wl.name}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex-1">
        {!activeWatchlist ? (
          <EmptyState
            className="py-8"
            icon={<ListFilter className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="No watchlists yet"
            description="Create a custom watchlist to track your favorite NSE stocks."
            action={
              <Link
                href="/watchlists"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-transparent bg-accent px-3 text-[12px] font-medium text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              >
                Create watchlist
              </Link>
            }
          />
        ) : activeWatchlist.symbols.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<ListFilter className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="Watchlist is empty"
            description={`Add NSE stocks to "${activeWatchlist.name}" to monitor live quotes here.`}
            action={
              <Link
                href="/watchlists"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-border-strong bg-surface-2 px-3 text-[12px] font-medium text-fg-primary transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              >
                Add stocks
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-border-subtle">
            {activeWatchlist.symbols.map((symbol) => (
              <WatchlistQuickRow key={symbol} symbol={symbol} />
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-border-subtle bg-surface-2/30 px-3 py-2">
        <Link
          href="/watchlists"
          className={cn(
            "flex items-center justify-between rounded-[5px] px-1.5 py-1 text-[12px] font-medium text-accent-text transition-colors hover:bg-accent-soft",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          )}
        >
          <span>Manage Watchlists</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
