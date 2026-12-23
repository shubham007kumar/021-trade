"use client";

import { Activity } from "lucide-react";
import { MarketRow } from "@/components/market/MarketRow";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { STOCKS } from "@/lib/stocks";

export function MarketTable() {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Activity
            className="h-4 w-4 shrink-0 text-accent-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <CardTitle className="truncate">Live Market Overview</CardTitle>
          <Badge variant="neutral">{STOCKS.length} NSE Stocks</Badge>
        </div>
        <span className="hidden shrink-0 text-[11px] text-fg-muted sm:inline">
          Click any stock to open chart &amp; order ticket
        </span>
      </CardHeader>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border-subtle bg-surface-2/60">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-surface-2 px-3 py-2 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                Symbol
              </th>
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                Prev Close
              </th>
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                LTP
              </th>
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                Change
              </th>
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                Intraday
              </th>
              <th
                scope="col"
                className="whitespace-nowrap px-3 py-2 text-right text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {STOCKS.map((stock) => (
              <MarketRow key={stock.symbol} stock={stock} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
