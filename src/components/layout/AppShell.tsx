"use client";

import { Suspense, type ReactNode } from "react";
import { AppBootstrap } from "@/components/layout/AppBootstrap";
import { AppHeader } from "@/components/layout/AppHeader";
import { ToastStack } from "@/components/layout/ToastStack";

function HeaderFallback() {
  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-surface-1">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-accent font-mono text-[11px] font-bold text-on-accent">
            02
          </span>
          <span className="text-[14px] font-semibold tracking-[-0.02em] text-fg-primary">
            021 Trade
          </span>
        </div>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AppBootstrap>
      <div className="flex min-h-screen flex-col bg-canvas text-fg-primary">
        <Suspense fallback={<HeaderFallback />}>
          <AppHeader />
        </Suspense>
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4">{children}</main>
        <footer className="border-t border-border-subtle bg-surface-1/60 px-4 py-2.5 text-[11px] text-fg-muted">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              021 Trade — Simulated browser-side market feed for demonstration only.
            </span>
            <span>
              Interactive charts powered by{" "}
              <a
                href="https://www.tradingview.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-text hover:underline"
              >
                TradingView Lightweight Charts
              </a>
              .
            </span>
          </div>
        </footer>
        <ToastStack />
      </div>
    </AppBootstrap>
  );
}
