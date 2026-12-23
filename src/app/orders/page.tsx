import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { OrdersTable } from "@/components/trade/OrdersTable";

export const metadata: Metadata = {
  title: "Orders — 021 Trade",
  description: "Executed equity order history and receipts.",
};

export default function OrdersPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-fg-primary">
            Orders
          </h1>
          <p className="text-[13px] leading-5 text-fg-muted">
            Full execution ledger sorted newest first. Click any order ID to view its receipt.
          </p>
        </div>

        <Link
          href="/trade"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] bg-accent px-3.5 text-[13px] font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          <ArrowLeftRight
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          New Trade
        </Link>
      </div>

      <OrdersTable />
    </div>
  );
}
