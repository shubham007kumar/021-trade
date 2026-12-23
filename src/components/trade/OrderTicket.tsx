"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, Wallet } from "lucide-react";
import { LiveChangeCell, LiveLtpCell } from "@/components/market/LivePriceCell";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { useHolding, usePortfolio, useStockQuote } from "@/lib/hooks/useStockSlice";
import {
  MINUS_SIGN,
  formatCompactQty,
  formatINR,
  parsePositiveIntegerQty,
} from "@/lib/money";
import { STOCKS, STOCK_MAP, isSymbolCode, type SymbolCode } from "@/lib/stocks";
import { portfolioStore, type OrderSide } from "@/lib/store/portfolioStore";

const QTY_PRESETS = [1, 10, 25, 50] as const;

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface OrderTicketProps {
  initialSymbol?: SymbolCode;
  initialSide?: OrderSide;
  onSymbolChange?: (symbol: SymbolCode) => void;
  onSideChange?: (side: OrderSide) => void;
}

export function OrderTicket({
  initialSymbol = "RELIANCE",
  initialSide = "BUY",
  onSymbolChange,
  onSideChange,
}: OrderTicketProps) {
  const router = useRouter();

  const [symbol, setSymbol] = useState<SymbolCode>(initialSymbol);
  const [side, setSide] = useState<OrderSide>(initialSide);
  const [qtyInput, setQtyInput] = useState<string>("1");
  const [error, setError] = useState<string | null>(null);
  const [submitState, setSubmitState] = useState<"idle" | "submitting" | "executed">("idle");
  const isSubmitting = submitState === "submitting";
  const isSubmitDisabled = submitState !== "idle";

  const submitLockRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const navFallbackTimerRef = useRef<number | null>(null);
  const routerRef = useRef(router);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    routerRef.current.prefetch("/orders/confirm");

    const resetTicketLock = () => {
      if (navFallbackTimerRef.current !== null) {
        window.clearTimeout(navFallbackTimerRef.current);
        navFallbackTimerRef.current = null;
      }
      submitLockRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      setSubmitState((prev) => (prev === "idle" ? prev : "idle"));
    };

    window.addEventListener("pageshow", resetTicketLock);

    return () => {
      window.removeEventListener("pageshow", resetTicketLock);
      // Reset when unmounted or hidden by Next.js cacheComponents / React <Activity>
      // so returning via Back, Holdings, or Orders never shows a disabled form.
      resetTicketLock();
    };
  }, []);

  const quote = useStockQuote(symbol);
  const portfolio = usePortfolio();
  const holding = useHolding(symbol);
  const meta = STOCK_MAP[symbol];

  const heldQty = holding?.qty ?? 0;
  const parsedQty = parsePositiveIntegerQty(qtyInput);
  const validQty = parsedQty.ok ? parsedQty.value : null;

  let orderValuePaise: number | null = null;
  if (validQty !== null) {
    const totalBig = BigInt(validQty) * BigInt(quote.ltpPaise);
    if (totalBig <= BigInt(Number.MAX_SAFE_INTEGER)) {
      orderValuePaise = Number(totalBig);
    }
  }

  const remainingCashPaise =
    orderValuePaise !== null ? portfolio.balancePaise - orderValuePaise : null;
  const remainingHeldQty = validQty !== null ? heldQty - validQty : null;

  const handleSymbolSelect = (nextValue: string) => {
    if (!isSymbolCode(nextValue)) return;
    setSymbol(nextValue);
    setError(null);
    onSymbolChange?.(nextValue);
  };

  const handleSideSelect = (nextSide: OrderSide) => {
    setSide(nextSide);
    setError(null);
    onSideChange?.(nextSide);
  };

  const handlePresetClick = (preset: number) => {
    setQtyInput(String(preset));
    setError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLockRef.current) return;
    submitLockRef.current = true;

    const parsed = parsePositiveIntegerQty(qtyInput);
    if (!parsed.ok) {
      setError(parsed.error);
      submitLockRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      return;
    }

    const totalBig = BigInt(parsed.value) * BigInt(quote.ltpPaise);
    if (totalBig > BigInt(Number.MAX_SAFE_INTEGER)) {
      setError("Order value exceeds supported range.");
      submitLockRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      return;
    }
    const computedTotalPaise = Number(totalBig);

    if (side === "BUY" && computedTotalPaise > portfolio.balancePaise) {
      setError(
        `Insufficient balance. Need ${formatINR(computedTotalPaise)}, available ${formatINR(portfolio.balancePaise)}.`
      );
      submitLockRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      return;
    }

    if (side === "SELL" && parsed.value > heldQty) {
      setError(`Insufficient shares. You hold ${heldQty} ${symbol}.`);
      submitLockRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      return;
    }

    setError(null);
    setSubmitState("submitting");

    const result = portfolioStore.executeOrder({
      symbol,
      side,
      qtyInput: parsed.value,
      idempotencyKey: idempotencyKeyRef.current,
    });

    if (!result.ok) {
      setError(result.error);
      setSubmitState("idle");
      submitLockRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      return;
    }

    // Order is already executed synchronously — show clear executed state while navigating
    setSubmitState("executed");
    router.push(`/orders/confirm?id=${encodeURIComponent(result.order.id)}`);

    // Safety net: unlock cleanly if route transition is ever cancelled or stalls
    if (navFallbackTimerRef.current !== null) {
      window.clearTimeout(navFallbackTimerRef.current);
    }
    navFallbackTimerRef.current = window.setTimeout(() => {
      submitLockRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      setSubmitState("idle");
      navFallbackTimerRef.current = null;
    }, 1500);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Order Ticket</CardTitle>
        <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
          Market Order
        </span>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {/* Symbol Selector */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="order-symbol"
              className="text-[12px] font-medium text-fg-secondary"
            >
              Stock
            </label>
            <div className="relative">
              <select
                id="order-symbol"
                value={symbol}
                onChange={(e) => handleSymbolSelect(e.target.value)}
                disabled={isSubmitting}
                className={cn(
                  "h-9 w-full appearance-none rounded-[6px] border border-border-control bg-surface-2 pl-3 pr-8 text-[13px] font-medium text-fg-primary",
                  "transition-colors hover:border-border-strong",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                  "disabled:cursor-not-allowed disabled:opacity-60"
                )}
              >
                {STOCKS.map((stock) => (
                  <option key={stock.symbol} value={stock.symbol}>
                    {stock.symbol} — {stock.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-[6px] border border-border-subtle bg-surface-2/60 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-fg-primary">
                  {meta.symbol}
                </p>
                <p className="truncate text-[11px] text-fg-muted">{meta.sector}</p>
              </div>
              <div className="flex flex-col items-end">
                <LiveLtpCell
                  symbol={symbol}
                  className="px-1 py-0 text-[14px] font-semibold"
                />
                <LiveChangeCell symbol={symbol} className="text-[11px]" />
              </div>
            </div>
          </div>

          {/* Segmented Buy / Sell Toggle */}
          <div
            role="group"
            aria-label="Order side"
            className="grid grid-cols-2 gap-1 rounded-[6px] border border-border-subtle bg-surface-2 p-1"
          >
            <button
              type="button"
              onClick={() => handleSideSelect("BUY")}
              aria-pressed={side === "BUY"}
              disabled={isSubmitting}
              className={cn(
                "h-8 cursor-pointer rounded-[4px] text-[13px] font-semibold transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                "disabled:cursor-not-allowed disabled:opacity-60",
                side === "BUY"
                  ? "bg-profit-fill text-white"
                  : "text-fg-secondary hover:text-fg-primary"
              )}
            >
              Buy
            </button>
            <button
              type="button"
              onClick={() => handleSideSelect("SELL")}
              aria-pressed={side === "SELL"}
              disabled={isSubmitting}
              className={cn(
                "h-8 cursor-pointer rounded-[4px] text-[13px] font-semibold transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                "disabled:cursor-not-allowed disabled:opacity-60",
                side === "SELL"
                  ? "bg-loss-fill text-white"
                  : "text-fg-secondary hover:text-fg-primary"
              )}
            >
              Sell
            </button>
          </div>

          {/* Quantity Input + Presets */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="order-qty"
                className="text-[12px] font-medium text-fg-secondary"
              >
                Quantity (shares)
              </label>
              <span className="num text-[11px] text-fg-muted">
                Held: {formatCompactQty(heldQty)}
              </span>
            </div>

            <input
              id="order-qty"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Enter quantity"
              value={qtyInput}
              disabled={isSubmitting}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "order-ticket-error" : undefined}
              onChange={(e) => {
                setQtyInput(e.target.value);
                if (error) setError(null);
              }}
              className={cn(
                "num h-9 w-full rounded-[6px] border bg-surface-2 px-3 text-[14px] font-medium text-fg-primary placeholder:text-fg-muted",
                "transition-colors focus-visible:outline-none focus-visible:ring-2",
                "disabled:cursor-not-allowed disabled:opacity-60",
                error
                  ? "border-loss focus-visible:ring-loss/40"
                  : "border-border-control hover:border-border-strong focus-visible:ring-accent/60"
              )}
            />

            <div className="grid grid-cols-4 gap-1.5">
              {QTY_PRESETS.map((preset) => {
                const active = qtyInput.trim() === String(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handlePresetClick(preset)}
                    className={cn(
                      "num h-7 cursor-pointer rounded-[6px] border text-[12px] font-medium transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                      "disabled:cursor-not-allowed disabled:opacity-60",
                      active
                        ? "border-accent/50 bg-accent-soft text-accent-text"
                        : "border-border-subtle bg-surface-2 text-fg-secondary hover:border-border-strong hover:text-fg-primary"
                    )}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Summary */}
          <div className="flex flex-col gap-2 rounded-[6px] border border-border-subtle bg-surface-2/60 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] text-fg-secondary">
                Estimated Order Value
              </span>
              <span
                data-testid="order-value"
                className="num text-[18px] font-bold leading-6 tracking-[-0.02em] text-fg-primary"
              >
                {orderValuePaise !== null ? formatINR(orderValuePaise) : "—"}
              </span>
            </div>

            <div className="h-px bg-border-subtle" />

            {side === "BUY" ? (
              <>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="inline-flex items-center gap-1.5 text-fg-muted">
                    <Wallet
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Available Cash
                  </span>
                  <span className="num font-medium text-fg-primary">
                    {formatINR(portfolio.balancePaise)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-fg-muted">Cash After Order</span>
                  <span
                    className={cn(
                      "num font-medium",
                      remainingCashPaise !== null && remainingCashPaise < 0
                        ? "text-loss"
                        : "text-fg-secondary"
                    )}
                  >
                    {remainingCashPaise !== null
                      ? formatINR(remainingCashPaise)
                      : "—"}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-fg-muted">Shares Held</span>
                  <span className="num font-medium text-fg-primary">
                    {formatCompactQty(heldQty)} {symbol}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-fg-muted">Shares After Order</span>
                  <span
                    className={cn(
                      "num font-medium",
                      remainingHeldQty !== null && remainingHeldQty < 0
                        ? "text-loss"
                        : "text-fg-secondary"
                    )}
                  >
                    {remainingHeldQty !== null
                      ? `${remainingHeldQty < 0 ? MINUS_SIGN : ""}${formatCompactQty(Math.abs(remainingHeldQty))} ${symbol}`
                      : "—"}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Inline Validation Error */}
          {error ? (
            <div
              id="order-ticket-error"
              role="alert"
              className="flex items-start gap-2 rounded-[6px] border border-loss/40 bg-loss-soft px-3 py-2 text-[12px] leading-4 text-loss"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          ) : null}

          {/* Submit */}
          <Button
            type="submit"
            variant={side === "BUY" ? "buy" : "sell"}
            disabled={isSubmitDisabled}
            aria-busy={isSubmitting || undefined}
            className="h-10 w-full text-[13px] font-semibold"
          >
            {submitState === "submitting" ? (
              <>
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Submitting Order…</span>
              </>
            ) : submitState === "executed" ? (
              <>
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Order Executed</span>
              </>
            ) : (
              <span>
                {side === "BUY" ? "Buy" : "Sell"} {symbol}
              </span>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
