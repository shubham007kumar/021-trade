"use client";

import { memo, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { CanvasSparkline } from "@/components/market/CanvasSparkline";
import { LiveChangeCell, LiveLtpCell } from "@/components/market/LivePriceCell";
import { formatINR } from "@/lib/money";
import type { StockMeta } from "@/lib/stocks";
import { cn } from "@/lib/cn";

export interface MarketRowProps {
  stock: StockMeta;
}

export const MarketRow = memo(function MarketRow({ stock }: MarketRowProps) {
  const router = useRouter();
  const tradeHref = `/trade?symbol=${stock.symbol}`;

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
      className="group h-[38px] cursor-pointer transition-colors hover:bg-surface-2/80"
    >
      <td className="sticky left-0 z-10 h-[38px] bg-surface-1 px-3 py-1.5 transition-colors group-hover:bg-surface-2">
        <Link
          href={tradeHref}
          className="flex min-w-0 items-baseline gap-2 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <span className="shrink-0 text-[13px] font-semibold leading-[18px] text-fg-primary group-hover:text-accent-text transition-colors">
            {stock.symbol}
          </span>
          <span className="hidden min-w-0 truncate text-[11px] leading-[16px] text-fg-muted sm:inline">
            {stock.name}
          </span>
          <span className="hidden shrink-0 text-[11px] leading-[16px] text-fg-muted/80 xl:inline">
            · {stock.sector}
          </span>
        </Link>
      </td>

      <td className="h-[38px] whitespace-nowrap px-3 py-1.5 text-right">
        <span className="num text-[13px] leading-[18px] text-fg-secondary">
          {formatINR(stock.prevClosePaise)}
        </span>
      </td>

      <td className="h-[38px] whitespace-nowrap px-3 py-1.5 text-right">
        <LiveLtpCell symbol={stock.symbol} />
      </td>

      <td className="h-[38px] whitespace-nowrap px-3 py-1.5 text-right">
        <LiveChangeCell symbol={stock.symbol} showAmount showPercent />
      </td>

      <td className="h-[38px] px-3 py-1.5">
        <div className="flex items-center justify-end">
          <CanvasSparkline symbol={stock.symbol} width={84} height={24} />
        </div>
      </td>

      <td className="h-[38px] whitespace-nowrap px-3 py-1.5 text-right">
        <Link
          href={tradeHref}
          aria-label={`Trade ${stock.symbol}`}
          className={cn(
            "inline-flex h-6 items-center justify-center gap-1 rounded-[5px] border border-border-subtle bg-surface-2 px-2 text-[11px] font-medium text-fg-primary transition-colors",
            "hover:border-accent/50 hover:bg-accent-soft hover:text-accent-text",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          )}
        >
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Trade</span>
        </Link>
      </td>
    </tr>
  );
});

MarketRow.displayName = "MarketRow";
