"use client";

import { memo, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { LiveLtpCell } from "@/components/market/LivePriceCell";
import { useHolding, useStockQuote } from "@/lib/hooks/useStockSlice";
import {
  calcPercentBps,
  formatCompactQty,
  formatINR,
  formatPercentBps,
  formatSignedINR,
} from "@/lib/money";
import { STOCK_MAP, type SymbolCode } from "@/lib/stocks";
import { cn } from "@/lib/cn";

export interface HoldingRowProps {
  symbol: SymbolCode;
}

function HoldingRowBase({ symbol }: HoldingRowProps) {
  const router = useRouter();
  const holding = useHolding(symbol);
  const quote = useStockQuote(symbol);

  if (!holding || holding.qty <= 0) {
    return null;
  }

  const meta = STOCK_MAP[symbol];
  const currentValuePaise = holding.qty * quote.ltpPaise;
  const pnlPaise = currentValuePaise - holding.totalCostPaise;
  const pnlBps = calcPercentBps(pnlPaise, holding.totalCostPaise);

  const isProfit = pnlPaise > 0;
  const isLoss = pnlPaise < 0;
  const pnlColorClass = isProfit
    ? "text-profit"
    : isLoss
      ? "text-loss"
      : "text-fg-secondary";
  const pnlGlyph = isProfit ? "▲" : isLoss ? "▼" : null;
  const tradeHref = `/trade?symbol=${symbol}`;

  const handleRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, button")) {
      return;
    }
    router.push(tradeHref);
  };

  return (
    <tr
      onClick={handleRowClick}
      className="h-11 cursor-pointer border-b border-border-subtle bg-surface-1 transition-colors last:border-b-0 hover:bg-surface-2/70"
    >
      <td className="px-3 py-2 align-middle">
        <Link
          href={tradeHref}
          className="group inline-flex min-w-0 flex-col rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <span className="text-[13px] font-semibold leading-[18px] text-fg-primary transition-colors group-hover:text-accent-text">
            {symbol}
          </span>
          <span className="max-w-[200px] truncate text-[11px] leading-[14px] text-fg-muted">
            {meta.name} · {meta.sector}
          </span>
        </Link>
      </td>

      <td className="num px-3 py-2 text-right align-middle text-[13px] font-medium leading-[18px] text-fg-primary whitespace-nowrap">
        {formatCompactQty(holding.qty)}
      </td>

      <td className="num px-3 py-2 text-right align-middle text-[13px] leading-[18px] text-fg-secondary whitespace-nowrap">
        {formatINR(holding.avgCostPaise)}
      </td>

      <td className="px-3 py-2 text-right align-middle whitespace-nowrap">
        <LiveLtpCell symbol={symbol} />
      </td>

      <td className="num px-3 py-2 text-right align-middle text-[13px] font-medium leading-[18px] text-fg-primary whitespace-nowrap">
        {formatINR(currentValuePaise)}
      </td>

      <td className="num px-3 py-2 text-right align-middle whitespace-nowrap">
        <div className={cn("inline-flex flex-col items-end", pnlColorClass)}>
          <span className="inline-flex items-center gap-1 text-[13px] font-semibold leading-[16px]">
            {pnlGlyph ? (
              <span aria-hidden="true" className="text-[9px] leading-none">
                {pnlGlyph}
              </span>
            ) : null}
            <span>{formatSignedINR(pnlPaise)}</span>
          </span>
          <span
            className={cn(
              "text-[11px] font-medium leading-[14px]",
              pnlPaise === 0 ? "text-fg-muted" : "opacity-90"
            )}
          >
            {formatPercentBps(pnlBps, { signed: true })}
          </span>
        </div>
      </td>

      <td className="px-3 py-2 text-right align-middle whitespace-nowrap">
        <Link
          href={tradeHref}
          aria-label={`Trade ${symbol}`}
          title={`Trade ${symbol}`}
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-transparent text-fg-muted transition-colors",
            "hover:border-border-strong hover:bg-surface-2 hover:text-accent-text",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          )}
        >
          <ArrowLeftRight
            className="h-3.5 w-3.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </Link>
      </td>
    </tr>
  );
}

export const HoldingRow = memo(HoldingRowBase);
HoldingRow.displayName = "HoldingRow";
