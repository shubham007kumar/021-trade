"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BellPlus,
  CheckCircle2,
  ChevronDown,
  Info,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { LiveLtpCell } from "@/components/market/LivePriceCell";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { useStockQuote } from "@/lib/hooks/useStockSlice";
import {
  calcPercentBps,
  formatINR,
  formatPercentBps,
  parseRupeesToPaise,
} from "@/lib/money";
import { STOCKS, STOCK_MAP, isSymbolCode, type SymbolCode } from "@/lib/stocks";
import { alertsStore, type AlertDirection } from "@/lib/store/alertsStore";

const CONFIRMATION_TIMEOUT_MS = 4000;

export function AlertForm() {
  const symbolId = useId();
  const targetId = useId();
  const errorId = useId();
  const hintId = useId();
  const statusId = useId();

  const [symbol, setSymbol] = useState<SymbolCode>(STOCKS[0].symbol);
  const [direction, setDirection] = useState<AlertDirection>("above");
  const [targetInput, setTargetInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quote = useStockQuote(symbol);
  const selectedStock = STOCK_MAP[symbol];

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current) {
        clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const parsedPreview = useMemo(() => {
    if (!targetInput.trim()) return null;
    return parseRupeesToPaise(targetInput);
  }, [targetInput]);

  const previewMeta = useMemo(() => {
    if (!parsedPreview?.ok) return null;
    const targetPaise = parsedPreview.value;
    const deltaPaise = targetPaise - quote.ltpPaise;
    const distanceBps = calcPercentBps(deltaPaise, quote.ltpPaise);
    const distanceLabel =
      deltaPaise > 0
        ? `${formatPercentBps(distanceBps, { signed: true })} above`
        : deltaPaise < 0
        ? `${formatPercentBps(distanceBps, { signed: true })} below`
        : "at live price";

    const alreadyTriggeredSide =
      direction === "above"
        ? quote.ltpPaise >= targetPaise
        : quote.ltpPaise <= targetPaise;

    return {
      targetPaise,
      distanceLabel,
      alreadyTriggeredSide,
    };
  }, [direction, parsedPreview, quote.ltpPaise]);

  function clearConfirmation() {
    if (confirmTimerRef.current) {
      clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    setConfirmed(false);
  }

  function handleSymbolChange(next: string) {
    if (!isSymbolCode(next)) return;
    setSymbol(next);
    if (confirmed) clearConfirmation();
  }

  function handleDirectionChange(next: AlertDirection) {
    setDirection(next);
    if (confirmed) clearConfirmation();
  }

  function handleTargetChange(next: string) {
    setTargetInput(next);
    if (error) setError(null);
    if (confirmed) clearConfirmation();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = parseRupeesToPaise(targetInput);
    if (!parsed.ok) {
      setError(parsed.error);
      clearConfirmation();
      return;
    }

    const result = alertsStore.createAlert({
      symbol,
      direction,
      targetInput,
    });

    if (!result.ok) {
      setError(result.error);
      clearConfirmation();
      return;
    }

    setError(null);
    setTargetInput("");
    clearConfirmation();
    setConfirmed(true);
    confirmTimerRef.current = setTimeout(() => {
      setConfirmed(false);
      confirmTimerRef.current = null;
    }, CONFIRMATION_TIMEOUT_MS);
  }

  const describedBy = [error ? errorId : null, previewMeta ? hintId : null, confirmed ? statusId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div className="flex items-center gap-2">
          <CardTitle>Create Price Alert</CardTitle>
          <span className="hidden text-[12px] text-fg-muted sm:inline">
            · {selectedStock.sector}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[12px]">
          <span className="text-fg-muted">Live LTP</span>
          <LiveLtpCell symbol={symbol} className="bg-surface-2 font-semibold" />
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
            {/* Symbol picker */}
            <div className="md:col-span-4">
              <label
                htmlFor={symbolId}
                className="mb-1 block text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                Stock
              </label>
              <div className="relative">
                <select
                  id={symbolId}
                  value={symbol}
                  onChange={(e) => handleSymbolChange(e.target.value)}
                  className={cn(
                    "h-9 w-full cursor-pointer appearance-none rounded-[6px] border border-border-control bg-surface-2 pl-3 pr-8 text-[13px] font-medium text-fg-primary transition-colors",
                    "hover:border-border-strong",
                    "focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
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
            </div>

            {/* Direction segmented toggle */}
            <div className="md:col-span-3">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
                Condition
              </span>
              <div
                role="group"
                aria-label="Alert trigger direction"
                className="grid h-9 grid-cols-2 gap-1 rounded-[6px] border border-border-control bg-surface-2 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={direction === "above"}
                  onClick={() => handleDirectionChange("above")}
                  className={cn(
                    "inline-flex cursor-pointer items-center justify-center gap-1 rounded-[4px] px-2 text-[12px] font-semibold transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                    direction === "above"
                      ? "bg-profit-soft text-profit ring-1 ring-profit/30"
                      : "text-fg-secondary hover:bg-surface-3 hover:text-fg-primary"
                  )}
                >
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Above ≥</span>
                </button>
                <button
                  type="button"
                  aria-pressed={direction === "below"}
                  onClick={() => handleDirectionChange("below")}
                  className={cn(
                    "inline-flex cursor-pointer items-center justify-center gap-1 rounded-[4px] px-2 text-[12px] font-semibold transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                    direction === "below"
                      ? "bg-loss-soft text-loss ring-1 ring-loss/30"
                      : "text-fg-secondary hover:bg-surface-3 hover:text-fg-primary"
                  )}
                >
                  <TrendingDown className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Below ≤</span>
                </button>
              </div>
            </div>

            {/* Target price input */}
            <div className="md:col-span-3">
              <label
                htmlFor={targetId}
                className="mb-1 block text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted"
              >
                Target Price (₹)
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] font-medium text-fg-muted"
                >
                  ₹
                </span>
                <input
                  id={targetId}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  spellCheck={false}
                  value={targetInput}
                  onChange={(e) => handleTargetChange(e.target.value)}
                  placeholder="e.g. 2950.50"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy || undefined}
                  className={cn(
                    "num h-9 w-full rounded-[6px] border bg-surface-1 pl-7 pr-3 text-[13px] font-medium text-fg-primary placeholder:text-fg-muted/70 transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2",
                    error
                      ? "border-loss focus-visible:border-loss focus-visible:ring-loss/35"
                      : "border-border-control hover:border-border-strong focus-visible:border-accent focus-visible:ring-accent/40"
                  )}
                />
              </div>
            </div>

            {/* Submit */}
            <div className="md:col-span-2">
              <Button type="submit" variant="primary" size="md" className="w-full">
                <BellPlus className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Set Alert</span>
              </Button>
            </div>
          </div>

          {/* Feedback messages */}
          <div className="flex flex-col gap-2 empty:hidden">
            {error ? (
              <p
                id={errorId}
                role="alert"
                className="flex items-center gap-1.5 text-[12px] font-medium text-loss"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{error}</span>
              </p>
            ) : null}

            {!error && previewMeta ? (
              <p id={hintId} className="num text-[12px] text-fg-secondary">
                Live: <span className="font-medium text-fg-primary">{formatINR(quote.ltpPaise)}</span>{" "}
                <span className="text-fg-muted">({previewMeta.distanceLabel})</span>
              </p>
            ) : null}

            {!error && previewMeta?.alreadyTriggeredSide ? (
              <div
                role="note"
                className="flex items-start gap-2 rounded-[6px] border border-info/25 bg-info-soft px-3 py-2 text-[12px] leading-4 text-info"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {direction === "above"
                    ? "Already above target — will trigger on the next upward crossing from below."
                    : "Already below target — will trigger on the next downward crossing from above."}
                </span>
              </div>
            ) : null}

            {confirmed ? (
              <p
                id={statusId}
                role="status"
                aria-live="polite"
                className="flex items-center gap-1.5 text-[12px] font-medium text-profit"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Alert created</span>
              </p>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
