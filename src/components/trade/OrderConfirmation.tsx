"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  ReceiptText,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatISTDateTime } from "@/lib/formatTime";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { usePortfolio } from "@/lib/hooks/useStockSlice";
import { formatCompactQty, formatINR } from "@/lib/money";
import { STOCK_MAP } from "@/lib/stocks";

export interface OrderConfirmationProps {
  orderId: string;
}

export function OrderConfirmation({ orderId }: OrderConfirmationProps) {
  const [copied, setCopied] = useState(false);
  const hydrated = useHydrated();
  const portfolio = usePortfolio();

  const order = portfolio.orders.find((item) => item.id === orderId);

  const handleCopyId = async () => {
    if (!order) return;
    try {
      await navigator.clipboard?.writeText(order.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (!hydrated) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardContent className="flex flex-col gap-3 py-8">
          <div className="mx-auto h-10 w-10 animate-pulse rounded-full bg-surface-2" />
          <div className="mx-auto h-4 w-36 animate-pulse rounded-[4px] bg-surface-2" />
          <div className="mx-auto h-3 w-48 animate-pulse rounded-[4px] bg-surface-2" />
          <div className="mt-4 h-48 w-full animate-pulse rounded-[6px] bg-surface-2" />
        </CardContent>
      </Card>
    );
  }

  if (!order) {
    return (
      <Card className="mx-auto max-w-lg">
        <EmptyState
          icon={
            <ReceiptText
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          }
          title="Order not found"
          description="This order receipt could not be found in your local order history."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/orders"
                className="inline-flex h-9 items-center justify-center rounded-[6px] border border-border-strong bg-surface-2 px-3.5 text-[13px] font-medium text-fg-primary transition-colors hover:bg-surface-3"
              >
                Order History
              </Link>
              <Link
                href="/trade"
                className="inline-flex h-9 items-center justify-center rounded-[6px] bg-accent px-3.5 text-[13px] font-medium text-on-accent transition-colors hover:bg-accent-hover"
              >
                Go to Trade
              </Link>
            </div>
          }
        />
      </Card>
    );
  }

  const stockMeta = STOCK_MAP[order.symbol];

  return (
    <Card className="mx-auto max-w-lg overflow-hidden">
      <div className="flex flex-col items-center gap-2 border-b border-border-subtle px-6 py-6 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-profit-soft text-profit">
          <CheckCircle2
            className="h-5 w-5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
        <Badge variant="profit">Order Executed</Badge>
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-fg-primary">
          {order.side === "BUY" ? "Bought" : "Sold"} {formatCompactQty(order.qty)}{" "}
          {order.symbol}
        </h1>
        <p className="text-[12px] text-fg-muted">{stockMeta.name}</p>

        <div className="mt-1 inline-flex items-center gap-1.5 rounded-[6px] border border-border-subtle bg-surface-2 px-2.5 py-1">
          <span className="font-mono text-[11px] text-fg-secondary">
            {order.id}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopyId}
            aria-label="Copy order ID"
            className="h-6 px-1.5 text-[11px]"
          >
            {copied ? (
              <>
                <Check
                  className="h-3 w-3 text-profit"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="text-profit">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </Button>
        </div>
      </div>

      <CardContent className="p-0">
        <dl className="divide-y divide-border-subtle text-[13px]">
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-fg-muted">Symbol</dt>
            <dd className="font-semibold text-fg-primary">{order.symbol}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-fg-muted">Side</dt>
            <dd>
              <Badge variant={order.side === "BUY" ? "profit" : "loss"}>
                {order.side}
              </Badge>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-fg-muted">Quantity</dt>
            <dd className="num font-medium text-fg-primary">
              {formatCompactQty(order.qty)} {order.qty === 1 ? "share" : "shares"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-fg-muted">Executed Price</dt>
            <dd className="num font-medium text-fg-primary">
              {formatINR(order.executedPricePaise)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 bg-surface-2/40 px-5 py-3">
            <dt className="font-medium text-fg-secondary">Total Value</dt>
            <dd className="num text-[15px] font-bold text-fg-primary">
              {formatINR(order.totalValuePaise)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-fg-muted">Updated Cash Balance</dt>
            <dd className="num font-medium text-fg-primary">
              {formatINR(order.balanceAfterPaise)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-fg-muted">Updated Holding</dt>
            <dd className="num text-right font-medium text-fg-primary">
              {order.holdingQtyAfter > 0
                ? `${formatCompactQty(order.holdingQtyAfter)} ${order.holdingQtyAfter === 1 ? "share" : "shares"} @ ${formatINR(order.holdingAvgCostAfterPaise)}`
                : "0 shares"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <dt className="text-fg-muted">Timestamp</dt>
            <dd className="num font-mono text-[12px] text-fg-secondary">
              {formatISTDateTime(order.createdAt)}
            </dd>
          </div>
        </dl>

        <div className="grid grid-cols-1 gap-2 border-t border-border-subtle p-4 sm:grid-cols-3">
          <Link
            href="/holdings"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] border border-border-strong bg-surface-2 px-3 text-[12px] font-medium text-fg-primary transition-colors hover:bg-surface-3"
          >
            <Briefcase
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            View Holdings
          </Link>
          <Link
            href="/orders"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] border border-border-strong bg-surface-2 px-3 text-[12px] font-medium text-fg-primary transition-colors hover:bg-surface-3"
          >
            <ReceiptText
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Order History
          </Link>
          <Link
            href={`/trade?symbol=${order.symbol}&side=${order.side}`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] bg-accent px-3 text-[12px] font-medium text-on-accent transition-colors hover:bg-accent-hover"
          >
            <ArrowLeftRight
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            New Order
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
