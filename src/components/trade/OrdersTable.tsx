"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, ReceiptText } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatISTDateTime } from "@/lib/formatTime";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { usePortfolio } from "@/lib/hooks/useStockSlice";
import { formatCompactQty, formatINR } from "@/lib/money";

export interface OrdersTableProps {
  limit?: number;
  compact?: boolean;
  title?: string;
}

export function OrdersTable({
  limit,
  compact = false,
  title = "Order History",
}: OrdersTableProps) {
  const hydrated = useHydrated();
  const portfolio = usePortfolio();

  const sortedOrders = useMemo(() => {
    const copy = [...portfolio.orders].sort((a, b) => b.createdAt - a.createdAt);
    return typeof limit === "number" ? copy.slice(0, limit) : copy;
  }, [limit, portfolio.orders]);

  const totalCount = portfolio.orders.length;

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>{title}</CardTitle>
          {hydrated && totalCount > 0 ? (
            <Badge variant="neutral" className="num">
              {totalCount}
            </Badge>
          ) : null}
        </div>

        {compact && hydrated && totalCount > (limit ?? 0) ? (
          <Link
            href="/orders"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-accent-text hover:underline"
          >
            <span>View all orders</span>
            <ArrowRight
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        ) : null}
      </CardHeader>

      {!hydrated ? (
        <div className="flex flex-col gap-2 p-4">
          <div className="h-11 animate-pulse rounded-[6px] bg-surface-2" />
          <div className="h-11 animate-pulse rounded-[6px] bg-surface-2" />
        </div>
      ) : sortedOrders.length === 0 ? (
        <EmptyState
          icon={
            <ReceiptText
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          }
          title="No orders placed yet"
          description="Executed buy and sell orders will appear here with full execution receipts."
          action={
            compact ? undefined : (
              <Link
                href="/trade"
                className="inline-flex h-9 items-center justify-center rounded-[6px] bg-accent px-3.5 text-[13px] font-medium text-on-accent transition-colors hover:bg-accent-hover"
              >
                Place Your First Order
              </Link>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-2/50 text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                <th className="px-4 py-2.5">Order ID</th>
                <th className="px-3 py-2.5">Symbol</th>
                <th className="px-3 py-2.5">Side</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5 text-right">Exec Price</th>
                <th className="px-3 py-2.5 text-right">Total Value</th>
                <th className="px-3 py-2.5">Time (IST)</th>
                <th className="px-4 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {sortedOrders.map((order) => (
                <tr
                  key={order.id}
                  className="h-11 transition-colors hover:bg-surface-2/50"
                >
                  <td className="px-4 py-0">
                    <Link
                      href={`/orders/confirm?id=${encodeURIComponent(order.id)}`}
                      title={order.id}
                      className="font-mono text-[12px] text-accent-text hover:underline"
                    >
                      {order.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="px-3 py-0">
                    <Link
                      href={`/trade?symbol=${order.symbol}&side=${order.side}`}
                      className="font-semibold text-fg-primary hover:text-accent-text"
                    >
                      {order.symbol}
                    </Link>
                  </td>
                  <td className="px-3 py-0">
                    <Badge variant={order.side === "BUY" ? "profit" : "loss"}>
                      {order.side}
                    </Badge>
                  </td>
                  <td className="num px-3 py-0 text-right font-medium text-fg-primary">
                    {formatCompactQty(order.qty)}
                  </td>
                  <td className="num px-3 py-0 text-right text-fg-secondary">
                    {formatINR(order.executedPricePaise)}
                  </td>
                  <td className="num px-3 py-0 text-right font-medium text-fg-primary">
                    {formatINR(order.totalValuePaise)}
                  </td>
                  <td className="num whitespace-nowrap px-3 py-0 font-mono text-[12px] text-fg-muted">
                    {formatISTDateTime(order.createdAt)}
                  </td>
                  <td className="px-4 py-0 text-right">
                    <Badge variant="profit">{order.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
