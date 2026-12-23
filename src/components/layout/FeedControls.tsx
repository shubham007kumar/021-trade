"use client";

import { useState } from "react";
import { Pause, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { marketFeed } from "@/lib/market/feed";
import { TICK_RATE_PRESETS } from "@/lib/market/types";
import { useFeedStats } from "@/lib/hooks/useStockSlice";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { watchlistStore } from "@/lib/store/watchlistStore";
import { portfolioStore } from "@/lib/store/portfolioStore";
import { alertsStore } from "@/lib/store/alertsStore";
import { cn } from "@/lib/cn";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

export function FeedControls() {
  const stats = useFeedStats();
  const hydrated = useHydrated();
  const [openMenu, setOpenMenu] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleReset = () => {
    watchlistStore.reset();
    portfolioStore.reset();
    alertsStore.reset();
    setConfirmReset(false);
    setOpenMenu(false);
  };

  return (
    <div className="relative flex items-center gap-1.5">
      <div className="flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-2 px-2 py-1">
        <span
          aria-hidden="true"
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            stats.paused ? "bg-warning" : "bg-profit animate-pulse"
          )}
        />

        <div className="hidden items-center gap-0.5 sm:flex" role="group" aria-label="Tick rate">
          {([1, 10, 50] as const).map((rate) => {
            const active = stats.configuredTps === rate;
            return (
              <button
                key={rate}
                type="button"
                onClick={() => marketFeed.setTickRate(rate)}
                className={cn(
                  "cursor-pointer rounded-full px-1.5 py-0.5 font-mono text-[11px] font-medium leading-[14px] transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                  active
                    ? "bg-surface-3 text-fg-primary"
                    : "text-fg-muted hover:text-fg-primary"
                )}
                aria-pressed={active}
              >
                {rate}/s
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => marketFeed.setPaused(!stats.paused)}
          aria-label={stats.paused ? "Resume live feed" : "Pause live feed"}
          title={stats.paused ? "Resume live feed" : "Pause live feed"}
          className={cn(
            "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-fg-secondary transition-colors",
            "hover:bg-surface-3 hover:text-fg-primary",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          )}
        >
          {stats.paused ? (
            <Play className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Pause className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        <span className="hidden h-3 w-px bg-border-subtle md:block" aria-hidden="true" />

        <span className="num hidden min-w-[94px] font-mono text-[11px] font-medium leading-[14px] text-fg-muted md:inline-block">
          {hydrated ? `${stats.actualTps} TPS · ${stats.fps} FPS` : "10 TPS · 60 FPS"}
        </span>

        <button
          type="button"
          onClick={() => setOpenMenu((v) => !v)}
          aria-label="Feed settings"
          aria-expanded={openMenu}
          className={cn(
            "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-fg-muted transition-colors",
            "hover:bg-surface-3 hover:text-fg-primary",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          )}
        >
          <SlidersHorizontal className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {openMenu ? (
        <>
          <div
            className="fixed inset-0 z-40"
            aria-hidden="true"
            onClick={() => setOpenMenu(false)}
          />
          <div
            className="floating-shadow absolute right-0 top-10 z-50 w-64 rounded-[10px] border border-border-strong bg-surface-1 p-3"
            role="menu"
            aria-label="Market feed controls"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Mock Feed Rate
              </span>
              <span className="num font-mono text-[11px] text-fg-secondary">
                {stats.configuredTps} ticks/s
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {TICK_RATE_PRESETS.map((rate) => {
                const active = stats.configuredTps === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => marketFeed.setTickRate(rate)}
                    className={cn(
                      "cursor-pointer rounded-[6px] border px-2 py-1 font-mono text-[11px] font-medium transition-colors",
                      active
                        ? "border-accent bg-accent-soft text-accent-text"
                        : "border-border-subtle bg-surface-2 text-fg-secondary hover:text-fg-primary"
                    )}
                  >
                    {rate}/s
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-1.5 border-t border-border-subtle pt-3">
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => marketFeed.stepOnce()}
              >
                Step +1 Tick
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => marketFeed.setPaused(!stats.paused)}
              >
                {stats.paused ? "Resume" : "Pause"}
              </Button>
            </div>

            <div className="mt-2 border-t border-border-subtle pt-2">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-loss hover:bg-loss-soft hover:text-loss"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Reset Demo Data
              </Button>
            </div>
          </div>
        </>
      ) : null}

      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset demo data?"
        description="This restores default watchlists, resets wallet cash to ₹10,00,000.00, and clears all holdings, orders, and price alerts."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleReset}>
              Reset Everything
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-fg-secondary">
          Changes apply immediately and sync across open browser tabs.
        </p>
      </Dialog>
    </div>
  );
}
