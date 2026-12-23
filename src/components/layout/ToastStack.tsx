"use client";

import Link from "next/link";
import { BellRing, TrendingDown, TrendingUp, X } from "lucide-react";
import { useToasts } from "@/lib/hooks/useStockSlice";
import { alertsStore } from "@/lib/store/alertsStore";
import { formatINR } from "@/lib/money";
import { formatISTTime } from "@/lib/formatTime";
import { cn } from "@/lib/cn";

export function ToastStack() {
  const toasts = useToasts();

  if (toasts.length === 0) return null;

  return (
    <section
      aria-live="polite"
      aria-label="Triggered price alerts"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {toasts.length >= 2 ? (
        <div className="pointer-events-auto flex items-center justify-between rounded-[8px] border border-border-strong bg-surface-3 px-3 py-1.5 text-[11px] font-medium text-fg-secondary">
          <span>{toasts.length} alerts triggered</span>
          <button
            type="button"
            onClick={() => alertsStore.dismissAllToasts()}
            className="cursor-pointer text-accent-text hover:underline"
          >
            Dismiss all
          </button>
        </div>
      ) : null}

      <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pr-0.5">
        {toasts.map((toast) => {
          const isAbove = toast.direction === "above";
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                "floating-shadow pointer-events-auto relative overflow-hidden rounded-[10px] border border-border-strong bg-surface-1 p-3 pl-4",
                "border-l-[3px]",
                isAbove ? "border-l-profit" : "border-l-loss"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={cn(
                      "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                      isAbove ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss"
                    )}
                  >
                    {isAbove ? (
                      <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <BellRing className="h-3.5 w-3.5 text-warning" strokeWidth={1.75} aria-hidden="true" />
                      <span className="text-[13px] font-semibold text-fg-primary">
                        {toast.symbol}
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-[0.02em] text-fg-muted">
                        Price Alert
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] leading-4 text-fg-secondary">
                      Crossed {toast.direction}{" "}
                      <span className="num font-medium text-fg-primary">
                        {formatINR(toast.targetPaise)}
                      </span>{" "}
                      at{" "}
                      <span className={cn("num font-medium", isAbove ? "text-profit" : "text-loss")}>
                        {formatINR(toast.triggeredPricePaise)}
                      </span>
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] text-fg-muted">
                      <span className="num font-mono">{formatISTTime(toast.triggeredAt)}</span>
                      <Link
                        href={`/trade?symbol=${toast.symbol}`}
                        onClick={() => alertsStore.dismissToast(toast.id)}
                        className="font-medium text-accent-text hover:underline"
                      >
                        Trade {toast.symbol}
                      </Link>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => alertsStore.dismissToast(toast.id)}
                  aria-label={`Dismiss ${toast.symbol} alert`}
                  className={cn(
                    "inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-fg-muted",
                    "transition-colors hover:bg-surface-2 hover:text-fg-primary",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                  )}
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
