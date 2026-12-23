"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeftRight,
  BellRing,
  Briefcase,
  ListFilter,
  ReceiptText,
  Wallet,
} from "lucide-react";
import { useAlerts, usePortfolio } from "@/lib/hooks/useStockSlice";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/cn";
import { FeedControls } from "@/components/layout/FeedControls";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: Activity, match: (p: string) => p === "/" },
  {
    href: "/watchlists",
    label: "Watchlists",
    icon: ListFilter,
    match: (p: string) => p.startsWith("/watchlists"),
  },
  {
    href: "/holdings",
    label: "Holdings",
    icon: Briefcase,
    match: (p: string) => p.startsWith("/holdings"),
  },
  {
    href: "/trade",
    label: "Trade",
    icon: ArrowLeftRight,
    match: (p: string) => p.startsWith("/trade"),
  },
  {
    href: "/orders",
    label: "Orders",
    icon: ReceiptText,
    match: (p: string) => p.startsWith("/orders"),
  },
  {
    href: "/alerts",
    label: "Alerts",
    icon: BellRing,
    match: (p: string) => p.startsWith("/alerts"),
  },
] as const;

export function AppHeader() {
  const pathname = usePathname();
  const portfolio = usePortfolio();
  const alerts = useAlerts();
  const hydrated = useHydrated();

  const activeAlertsCount = hydrated
    ? alerts.filter((alert) => alert.status === "active").length
    : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-surface-1">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-accent font-mono text-[11px] font-bold text-on-accent">
              02
            </span>
            <span className="text-[14px] font-semibold tracking-[-0.02em] text-fg-primary">
              021 Trade
            </span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-0.5 md:flex"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative inline-flex h-12 items-center gap-1.5 px-2.5 text-[13px] font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                    active
                      ? "text-fg-primary"
                      : "text-fg-secondary hover:text-fg-primary"
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-accent-text" : "text-fg-muted"
                    )}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                  {href === "/alerts" && activeAlertsCount > 0 ? (
                    <span className="num rounded-full bg-info-soft px-1.5 py-0 text-[10px] font-semibold leading-4 text-info">
                      {activeAlertsCount}
                    </span>
                  ) : null}
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-[2px] rounded-t-full bg-accent"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/holdings"
            className="hidden items-center gap-1.5 rounded-full border border-border-subtle bg-surface-2 px-2.5 py-1 text-[12px] transition-colors hover:border-border-strong xl:inline-flex"
            title="Available wallet cash"
          >
            <Wallet className="h-3.5 w-3.5 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-fg-muted">Cash</span>
            <span className="num font-semibold text-fg-primary">
              {formatINR(portfolio.balancePaise)}
            </span>
          </Link>

          <FeedControls />
          <ThemeToggle />
        </div>
      </div>

      {/* Compact mobile nav strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center gap-1 overflow-x-auto border-t border-border-subtle px-3 py-1 md:hidden"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors",
                active
                  ? "bg-accent-soft text-accent-text"
                  : "text-fg-secondary hover:bg-surface-2 hover:text-fg-primary"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
