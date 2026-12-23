import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { HoldingsSummary } from "@/components/holdings/HoldingsSummary";
import { HoldingsTable } from "@/components/holdings/HoldingsTable";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Holdings — 021 Trade",
  description: "Live portfolio valuation and exact integer-paise P&L.",
};

export default function HoldingsPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-fg-primary">
            Holdings
          </h1>
          <p className="mt-0.5 text-[13px] leading-5 text-fg-muted">
            Live portfolio valuation and exact integer-paise P&amp;L
          </p>
        </div>

        <Link
          href="/trade"
          className={cn(
            "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-[6px] border border-transparent bg-accent px-3.5 text-[13px] font-medium leading-5 text-on-accent whitespace-nowrap transition-colors",
            "hover:bg-accent-hover",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas"
          )}
        >
          <ArrowLeftRight
            className="h-3.5 w-3.5 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Trade</span>
        </Link>
      </div>

      <HoldingsSummary />
      <HoldingsTable />
    </div>
  );
}
