"use client";

import { useCallback, useMemo, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { LiveLtpCell } from "@/components/market/LivePriceCell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { cn } from "@/lib/cn";
import { STOCKS, type SymbolCode } from "@/lib/stocks";

export interface WatchlistPickerProps {
  open: boolean;
  onClose: () => void;
  watchlistName: string;
  selectedSymbols: readonly SymbolCode[];
  onAdd: (symbol: SymbolCode) => void;
  onRemove: (symbol: SymbolCode) => void;
}

export function WatchlistPicker({
  open,
  onClose,
  watchlistName,
  selectedSymbols,
  onAdd,
  onRemove,
}: WatchlistPickerProps) {
  const [query, setQuery] = useState("");

  const selectedSet = useMemo(() => new Set(selectedSymbols), [selectedSymbols]);

  const filteredStocks = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return STOCKS;
    return STOCKS.filter(
      (stock) =>
        stock.symbol.toLowerCase().includes(trimmed) ||
        stock.name.toLowerCase().includes(trimmed) ||
        stock.sector.toLowerCase().includes(trimmed)
    );
  }, [query]);

  const handleClose = useCallback(() => {
    setQuery("");
    onClose();
  }, [onClose]);

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={`Add stocks to ${watchlistName}`}
      description="Toggle instruments below. Changes save automatically."
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="num text-[12px] text-fg-muted">
            {selectedSymbols.length} of {STOCKS.length} stocks added
          </span>
          <Button variant="primary" size="sm" onClick={handleClose}>
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {/* Quick filter input */}
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by symbol, company, or sector..."
            aria-label="Filter available stocks"
            className={cn(
              "h-9 w-full rounded-[6px] border border-border-control bg-surface-2 px-3 pr-8 text-[13px] text-fg-primary placeholder:text-fg-muted",
              "transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40"
            )}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
              className={cn(
                "absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[5px] text-fg-muted",
                "hover:bg-surface-3 hover:text-fg-primary",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              )}
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* All 10 available stocks */}
        <div className="max-h-[360px] overflow-y-auto rounded-[8px] border border-border-subtle">
          {filteredStocks.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-fg-muted">
              No stocks match &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <ul role="list" className="divide-y divide-border-subtle">
              {filteredStocks.map((stock) => {
                const isAdded = selectedSet.has(stock.symbol);
                return (
                  <li
                    key={stock.symbol}
                    className={cn(
                      "flex items-center justify-between gap-3 px-3 py-2.5 transition-colors",
                      isAdded ? "bg-profit-soft/30" : "hover:bg-surface-2/60"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-semibold tracking-[0.01em] text-fg-primary">
                          {stock.symbol}
                        </span>
                        <Badge variant="neutral" className="hidden sm:inline-flex">
                          {stock.sector}
                        </Badge>
                      </div>
                      <p className="truncate text-[12px] text-fg-muted">{stock.name}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <LiveLtpCell symbol={stock.symbol} className="min-w-[88px] text-right" />

                      <button
                        type="button"
                        onClick={() =>
                          isAdded ? onRemove(stock.symbol) : onAdd(stock.symbol)
                        }
                        aria-pressed={isAdded}
                        aria-label={
                          isAdded
                            ? `Remove ${stock.symbol} from ${watchlistName}`
                            : `Add ${stock.symbol} to ${watchlistName}`
                        }
                        title={
                          isAdded ? "Click to remove from watchlist" : "Click to add to watchlist"
                        }
                        className={cn(
                          "inline-flex h-7 w-[82px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[6px] border text-[12px] font-medium transition-colors",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas",
                          isAdded
                            ? "border-profit/30 bg-profit-soft text-profit hover:border-loss/30 hover:bg-loss-soft hover:text-loss"
                            : "border-border-strong bg-surface-2 text-fg-primary hover:bg-surface-3"
                        )}
                      >
                        {isAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Add</span>
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  );
}
