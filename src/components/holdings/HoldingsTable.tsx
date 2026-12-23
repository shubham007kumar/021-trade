"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Lock,
  Pause,
  Unlock,
} from "lucide-react";
import { HoldingRow } from "@/components/holdings/HoldingRow";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { useHydrated } from "@/lib/hooks/useHydrated";
import {
  useSortedHoldingSymbols,
  type HoldingSortKey,
  type SortDirection,
} from "@/lib/hooks/useStockSlice";
import { cn } from "@/lib/cn";

const DEFAULT_DIR: Record<HoldingSortKey, SortDirection> = {
  symbol: "asc",
  currentValue: "desc",
  pnl: "desc",
};

function SortIcon({
  column,
  activeKey,
  direction,
}: {
  column: HoldingSortKey;
  activeKey: HoldingSortKey;
  direction: SortDirection;
}) {
  if (column !== activeKey) {
    return (
      <ChevronsUpDown
        className="h-3.5 w-3.5 shrink-0 text-fg-muted transition-colors group-hover:text-fg-secondary"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }

  return direction === "asc" ? (
    <ChevronUp
      className="h-3.5 w-3.5 shrink-0 text-accent-text"
      strokeWidth={1.75}
      aria-hidden="true"
    />
  ) : (
    <ChevronDown
      className="h-3.5 w-3.5 shrink-0 text-accent-text"
      strokeWidth={1.75}
      aria-hidden="true"
    />
  );
}

export function HoldingsTable() {
  const [sortKey, setSortKey] = useState<HoldingSortKey>("pnl");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [isOrderLocked, setIsOrderLocked] = useState(false);
  const [isHoveringBody, setIsHoveringBody] = useState(false);

  const hydrated = useHydrated();
  const pauseReorder = isOrderLocked || isHoveringBody;
  const symbols = useSortedHoldingSymbols(sortKey, sortDir, pauseReorder);

  const handleSort = (key: HoldingSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(DEFAULT_DIR[key]);
    }
  };

  const getAriaSort = (
    key: HoldingSortKey
  ): "ascending" | "descending" | "none" => {
    if (sortKey !== key) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  };

  const showHoverPausedBadge = !isOrderLocked && isHoveringBody && symbols.length > 1;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-wrap">
        <div className="flex items-center gap-2">
          <CardTitle>Open Positions</CardTitle>
          {hydrated ? (
            <Badge variant="neutral" className="num">
              {symbols.length}
            </Badge>
          ) : null}
          {isOrderLocked ? (
            <Badge variant="accent">
              <Lock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Order locked
            </Badge>
          ) : showHoverPausedBadge ? (
            <Badge variant="warning">
              <Pause className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Order paused
            </Badge>
          ) : null}
        </div>

        <Button
          variant="secondary"
          size="sm"
          aria-pressed={isOrderLocked}
          onClick={() => setIsOrderLocked((prev) => !prev)}
          className={cn(
            isOrderLocked &&
              "border-accent/50 bg-accent-soft text-accent-text hover:bg-accent-soft"
          )}
        >
          {isOrderLocked ? (
            <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Unlock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{isOrderLocked ? "Order locked" : "Lock order"}</span>
        </Button>
      </CardHeader>

      {!hydrated ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-2/60">
                <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Symbol
                </th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Qty
                </th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Avg Cost
                </th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  LTP
                </th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Current Value
                </th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  P&amp;L
                </th>
                <th className="w-12 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3].map((row) => (
                <tr
                  key={row}
                  className="h-11 border-b border-border-subtle last:border-b-0"
                >
                  <td className="px-3 py-2">
                    <div className="h-3.5 w-20 animate-pulse rounded-[4px] bg-surface-2" />
                    <div className="mt-1 h-2.5 w-36 animate-pulse rounded-[4px] bg-surface-2" />
                  </td>
                  <td className="px-3 py-2">
                    <div className="ml-auto h-3.5 w-10 animate-pulse rounded-[4px] bg-surface-2" />
                  </td>
                  <td className="px-3 py-2">
                    <div className="ml-auto h-3.5 w-20 animate-pulse rounded-[4px] bg-surface-2" />
                  </td>
                  <td className="px-3 py-2">
                    <div className="ml-auto h-5 w-20 animate-pulse rounded-[4px] bg-surface-2" />
                  </td>
                  <td className="px-3 py-2">
                    <div className="ml-auto h-3.5 w-24 animate-pulse rounded-[4px] bg-surface-2" />
                  </td>
                  <td className="px-3 py-2">
                    <div className="ml-auto h-3.5 w-20 animate-pulse rounded-[4px] bg-surface-2" />
                  </td>
                  <td className="px-3 py-2">
                    <div className="ml-auto h-7 w-7 animate-pulse rounded-[6px] bg-surface-2" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : symbols.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />}
          title="No holdings yet"
          description="Place a simulated buy order to track live positions and P&L."
          action={
            <Link
              href="/trade"
              className={cn(
                "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-[6px] border border-transparent bg-accent px-3.5 text-[13px] font-medium leading-5 text-on-accent whitespace-nowrap transition-colors",
                "hover:bg-accent-hover",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas"
              )}
            >
              Place First Order
            </Link>
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-2/60">
                  <th
                    scope="col"
                    aria-sort={getAriaSort("symbol")}
                    className="px-3 py-2.5 text-left"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort("symbol")}
                      className={cn(
                        "group inline-flex cursor-pointer items-center gap-1 rounded-[4px] text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                        sortKey === "symbol"
                          ? "text-accent-text"
                          : "text-fg-muted hover:text-fg-primary"
                      )}
                    >
                      <span>Symbol</span>
                      <SortIcon
                        column="symbol"
                        activeKey={sortKey}
                        direction={sortDir}
                      />
                    </button>
                  </th>

                  <th
                    scope="col"
                    className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted"
                  >
                    Qty
                  </th>

                  <th
                    scope="col"
                    className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted"
                  >
                    Avg Cost
                  </th>

                  <th
                    scope="col"
                    className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted"
                  >
                    LTP
                  </th>

                  <th
                    scope="col"
                    aria-sort={getAriaSort("currentValue")}
                    className="px-3 py-2.5 text-right"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort("currentValue")}
                      className={cn(
                        "group inline-flex cursor-pointer items-center justify-end gap-1 rounded-[4px] text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                        sortKey === "currentValue"
                          ? "text-accent-text"
                          : "text-fg-muted hover:text-fg-primary"
                      )}
                    >
                      <span>Current Value</span>
                      <SortIcon
                        column="currentValue"
                        activeKey={sortKey}
                        direction={sortDir}
                      />
                    </button>
                  </th>

                  <th
                    scope="col"
                    aria-sort={getAriaSort("pnl")}
                    className="px-3 py-2.5 text-right"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort("pnl")}
                      className={cn(
                        "group inline-flex cursor-pointer items-center justify-end gap-1 rounded-[4px] text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                        sortKey === "pnl"
                          ? "text-accent-text"
                          : "text-fg-muted hover:text-fg-primary"
                      )}
                    >
                      <span>P&amp;L</span>
                      <SortIcon
                        column="pnl"
                        activeKey={sortKey}
                        direction={sortDir}
                      />
                    </button>
                  </th>

                  <th scope="col" className="w-12 px-3 py-2.5 text-right">
                    <span className="sr-only">Quick trade</span>
                  </th>
                </tr>
              </thead>

              <tbody
                onPointerEnter={() => setIsHoveringBody(true)}
                onPointerLeave={() => setIsHoveringBody(false)}
              >
                {symbols.map((symbol) => (
                  <HoldingRow key={symbol} symbol={symbol} />
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-surface-2/30 px-4 py-2 text-[11px] text-fg-muted">
            <span>
              {isOrderLocked
                ? "Row order is locked while live LTP and P&L continue updating. Click a column header to re-sort."
                : "Re-ordering automatically pauses on hover so rows stay steady while P&L updates live."}
            </span>
            <span>Click any row to trade</span>
          </div>
        </>
      )}
    </Card>
  );
}
