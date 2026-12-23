"use client";

import { useEffect, useRef } from "react";
import { useStockQuote } from "@/lib/hooks/useStockSlice";
import { formatINR, formatPercentBps, formatSignedINR } from "@/lib/money";
import type { SymbolCode } from "@/lib/stocks";
import { cn } from "@/lib/cn";

const FLASH_THROTTLE_MS = 260;

function useTickFlashRef(symbol: SymbolCode, seq: number, flashDirection: "up" | "down" | null) {
  const ref = useRef<HTMLSpanElement>(null);
  const lastSeqRef = useRef(seq);
  const lastFlashAtRef = useRef(0);
  const flipRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seq === lastSeqRef.current || !flashDirection) {
      lastSeqRef.current = seq;
      return;
    }
    lastSeqRef.current = seq;

    const now = performance.now();
    if (now - lastFlashAtRef.current < FLASH_THROTTLE_MS) {
      return;
    }
    lastFlashAtRef.current = now;
    flipRef.current = !flipRef.current;
    el.setAttribute("data-flash", `${flashDirection}-${flipRef.current ? "a" : "b"}`);
  }, [symbol, seq, flashDirection]);

  return ref;
}

export function LiveLtpCell({
  symbol,
  className,
}: {
  symbol: SymbolCode;
  className?: string;
}) {
  const quote = useStockQuote(symbol);
  const flashRef = useTickFlashRef(symbol, quote.seq, quote.lastFlashDirection);

  const colorClass =
    quote.direction === "up"
      ? "text-profit"
      : quote.direction === "down"
      ? "text-loss"
      : "text-fg-primary";

  return (
    <span
      ref={flashRef}
      className={cn(
        "tick-cell num inline-block rounded-[6px] px-1.5 py-0.5 text-[13px] font-medium leading-[18px]",
        colorClass,
        className
      )}
    >
      {formatINR(quote.ltpPaise)}
    </span>
  );
}

export function LiveChangeCell({
  symbol,
  showAmount = true,
  showPercent = true,
  className,
}: {
  symbol: SymbolCode;
  showAmount?: boolean;
  showPercent?: boolean;
  className?: string;
}) {
  const quote = useStockQuote(symbol);
  const isUp = quote.changePaise > 0;
  const isDown = quote.changePaise < 0;

  const colorClass = isUp ? "text-profit" : isDown ? "text-loss" : "text-fg-muted";
  const triangle = isUp ? "▲ " : isDown ? "▼ " : "";

  return (
    <span className={cn("num inline-flex items-center gap-1 whitespace-nowrap text-[13px] leading-[18px]", colorClass, className)}>
      {showAmount ? (
        <span>
          {triangle}
          {formatSignedINR(quote.changePaise)}
        </span>
      ) : null}
      {showPercent ? (
        <span className={showAmount ? "text-[12px] opacity-90" : ""}>
          {showAmount
            ? `(${formatPercentBps(quote.changeBps, { signed: true })})`
            : `${triangle}${formatPercentBps(quote.changeBps, { signed: true })}`}
        </span>
      ) : null}
    </span>
  );
}
