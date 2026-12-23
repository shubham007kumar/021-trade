"use client";

import { memo } from "react";
import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeftRight, GripVertical, X } from "lucide-react";
import { CanvasSparkline } from "@/components/market/CanvasSparkline";
import { LiveChangeCell, LiveLtpCell } from "@/components/market/LivePriceCell";
import { cn } from "@/lib/cn";
import { STOCK_MAP, type SymbolCode } from "@/lib/stocks";

interface WatchlistRowInnerProps {
  symbol: SymbolCode;
  onRemove?: (symbol: SymbolCode) => void;
  dragHandleRef?: (element: HTMLElement | null) => void;
  dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
  isOverlay?: boolean;
}

function WatchlistRowInner({
  symbol,
  onRemove,
  dragHandleRef,
  dragHandleProps,
  isOverlay = false,
}: WatchlistRowInnerProps) {
  const stock = STOCK_MAP[symbol];

  return (
    <div
      className={cn(
        "flex h-[42px] w-full items-center gap-2 px-2.5 sm:gap-3 sm:px-3",
        isOverlay
          ? "floating-shadow rounded-[6px] border border-border-strong bg-surface-1 ring-2 ring-accent/50"
          : "bg-transparent transition-colors hover:bg-surface-2/70"
      )}
    >
      {/* Explicit drag handle */}
      <button
        ref={dragHandleRef}
        type="button"
        {...dragHandleProps}
        tabIndex={isOverlay ? -1 : dragHandleProps?.tabIndex}
        aria-label={`Reorder ${symbol}`}
        title={`Drag or press Space + Arrow keys to reorder ${symbol}`}
        className={cn(
          "inline-flex h-7 w-7 shrink-0 touch-none items-center justify-center rounded-[5px] text-fg-muted transition-colors",
          "hover:bg-surface-3 hover:text-fg-primary",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas",
          isOverlay ? "cursor-grabbing text-fg-primary" : "cursor-grab active:cursor-grabbing"
        )}
      >
        <GripVertical className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {/* Symbol + Company name (links directly to Trade ticket) */}
      <Link
        href={`/trade?symbol=${symbol}`}
        tabIndex={isOverlay ? -1 : undefined}
        className={cn(
          "group/link flex min-w-0 flex-1 items-baseline gap-2 rounded-[4px] py-1",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        )}
      >
        <span className="shrink-0 text-[13px] font-semibold tracking-[0.01em] text-fg-primary group-hover/link:text-accent-text">
          {symbol}
        </span>
        <span className="hidden truncate text-[12px] text-fg-muted sm:inline">
          {stock.name}
        </span>
      </Link>

      {/* Intraday sparkline (hidden on small screens) */}
      <div className="hidden w-[92px] shrink-0 items-center justify-center md:flex">
        <CanvasSparkline symbol={symbol} width={84} height={24} />
      </div>

      {/* Live LTP */}
      <div className="flex w-[96px] shrink-0 items-center justify-end sm:w-[104px]">
        <LiveLtpCell symbol={symbol} className="text-right" />
      </div>

      {/* Live Change (₹ & %) */}
      <div className="hidden w-[156px] shrink-0 items-center justify-end sm:flex">
        <LiveChangeCell symbol={symbol} showAmount showPercent />
      </div>

      {/* Actions: Trade & Remove */}
      <div className="flex w-[68px] shrink-0 items-center justify-end gap-0.5">
        <Link
          href={`/trade?symbol=${symbol}`}
          tabIndex={isOverlay ? -1 : undefined}
          aria-label={`Trade ${symbol}`}
          title={`Trade ${symbol}`}
          className={cn(
            "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-fg-muted transition-colors",
            "hover:bg-accent-soft hover:text-accent-text",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas"
          )}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </Link>

        {onRemove ? (
          <button
            type="button"
            onClick={() => onRemove(symbol)}
            aria-label={`Remove ${symbol}`}
            title={`Remove ${symbol} from watchlist`}
            className={cn(
              "inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-fg-muted transition-all",
              "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100",
              "hover:bg-loss-soft hover:text-loss",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas"
            )}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : (
          <span className="h-7 w-7 shrink-0" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

export interface WatchlistRowProps {
  symbol: SymbolCode;
  onRemove: (symbol: SymbolCode) => void;
}

export const WatchlistRow = memo(function WatchlistRow({
  symbol,
  onRemove,
}: WatchlistRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: symbol });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      data-symbol={symbol}
      className={cn(
        "group relative border-b border-border-subtle last:border-b-0",
        isDragging ? "z-10" : "z-0"
      )}
    >
      {isDragging ? (
        <div
          aria-hidden="true"
          className="mx-1.5 my-[2px] flex h-[38px] items-center rounded-[6px] border border-dashed border-accent/60 bg-accent-soft/40 px-3"
        >
          <span className="text-[12px] font-medium text-accent-text/80">{symbol}</span>
        </div>
      ) : (
        <WatchlistRowInner
          symbol={symbol}
          onRemove={onRemove}
          dragHandleRef={setActivatorNodeRef}
          dragHandleProps={{
            ...attributes,
            ...listeners,
          }}
        />
      )}
    </li>
  );
});

export function WatchlistRowOverlay({ symbol }: { symbol: SymbolCode }) {
  return (
    <div aria-hidden="true">
      <WatchlistRowInner symbol={symbol} isOverlay />
    </div>
  );
}
