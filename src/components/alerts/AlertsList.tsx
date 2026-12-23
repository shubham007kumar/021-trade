"use client";

import Link from "next/link";
import { BellRing, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { LiveLtpCell } from "@/components/market/LivePriceCell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";
import { formatISTDateTime } from "@/lib/formatTime";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useAlerts } from "@/lib/hooks/useStockSlice";
import { formatINR } from "@/lib/money";
import { STOCK_MAP } from "@/lib/stocks";
import { alertsStore, type AlertDirection, type PriceAlert } from "@/lib/store/alertsStore";

function DirectionChip({ direction }: { direction: AlertDirection }) {
  const isAbove = direction === "above";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold leading-[14px]",
        isAbove ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss"
      )}
    >
      {isAbove ? (
        <TrendingUp className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <TrendingDown className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{isAbove ? "Above ≥" : "Below ≤"}</span>
    </span>
  );
}

function DeleteAlertButton({ alert }: { alert: PriceAlert }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => alertsStore.deleteAlert(alert.id)}
      aria-label={`Delete alert for ${alert.symbol}`}
      title={`Delete alert for ${alert.symbol}`}
      className="text-fg-muted hover:bg-loss-soft hover:text-loss"
    >
      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
    </Button>
  );
}

function AlertsSkeleton() {
  return (
    <Card subtle>
      <CardHeader>
        <div className="h-4 w-28 animate-pulse rounded bg-surface-2" />
        <div className="h-5 w-16 animate-pulse rounded-full bg-surface-2" />
      </CardHeader>
      <div className="divide-y divide-border-subtle">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="space-y-1.5">
              <div className="h-3.5 w-24 animate-pulse rounded bg-surface-2" />
              <div className="h-3 w-40 animate-pulse rounded bg-surface-2" />
            </div>
            <div className="h-5 w-16 animate-pulse rounded-full bg-surface-2" />
            <div className="h-4 w-20 animate-pulse rounded bg-surface-2" />
            <div className="h-7 w-7 animate-pulse rounded bg-surface-2" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function AlertsList() {
  const alerts = useAlerts();
  const hydrated = useHydrated();

  if (!hydrated) {
    return <AlertsSkeleton />;
  }

  if (alerts.length === 0) {
    return (
      <Card subtle>
        <EmptyState
          icon={<BellRing className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          title="No price alerts yet"
          description="Set an above or below target price above to get notified the instant a stock crosses your level."
        />
      </Card>
    );
  }

  const activeAlerts = alerts.filter((alert) => alert.status === "active");
  const triggeredAlerts = alerts
    .filter((alert) => alert.status === "triggered")
    .sort((a, b) => (b.triggeredAt ?? b.createdAt) - (a.triggeredAt ?? a.createdAt));

  return (
    <div className="space-y-4">
      {/* Active Alerts */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CardTitle>Active Alerts</CardTitle>
            <Badge variant="info">Watching</Badge>
          </div>
          <Badge variant="neutral" className="num">
            {activeAlerts.length}
          </Badge>
        </CardHeader>

        {activeAlerts.length === 0 ? (
          <EmptyState
            icon={<BellRing className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="No active alerts"
            description="Create a new alert above to watch a stock for upward or downward crossings."
            className="py-9"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-2/60 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
                  <th scope="col" className="px-4 py-2.5">
                    Instrument
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Direction
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Target Price
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Live LTP
                  </th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right sm:table-cell">
                    Created
                  </th>
                  <th scope="col" className="w-14 px-4 py-2.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {activeAlerts.map((alert) => {
                  const stock = STOCK_MAP[alert.symbol];
                  return (
                    <tr
                      key={alert.id}
                      className="transition-colors hover:bg-surface-2/50"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/trade?symbol=${alert.symbol}`}
                          className="group inline-flex flex-col rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                        >
                          <span className="text-[13px] font-semibold leading-[18px] text-fg-primary group-hover:text-accent-text">
                            {alert.symbol}
                          </span>
                          <span className="text-[11px] leading-4 text-fg-muted">
                            {stock.name} · {stock.sector}
                          </span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <DirectionChip direction={alert.direction} />
                      </td>
                      <td className="num whitespace-nowrap px-4 py-3 text-right text-[13px] font-semibold text-fg-primary">
                        {formatINR(alert.targetPaise)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <LiveLtpCell symbol={alert.symbol} />
                      </td>
                      <td className="num hidden whitespace-nowrap px-4 py-3 text-right font-mono text-[11px] text-fg-muted sm:table-cell">
                        {formatISTDateTime(alert.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <DeleteAlertButton alert={alert} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Triggered Alerts */}
      <Card subtle>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CardTitle>Triggered Alerts</CardTitle>
            <Badge variant="warning">Triggered</Badge>
          </div>
          <Badge variant="neutral" className="num">
            {triggeredAlerts.length}
          </Badge>
        </CardHeader>

        {triggeredAlerts.length === 0 ? (
          <EmptyState
            icon={<BellRing className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="No triggered alerts"
            description="Alerts that cross their target price will move here with the exact trigger price and IST timestamp."
            className="py-9"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-2/60 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-muted">
                  <th scope="col" className="px-4 py-2.5">
                    Instrument
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Direction
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Target Price
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Triggered At
                  </th>
                  <th scope="col" className="w-14 px-4 py-2.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {triggeredAlerts.map((alert) => {
                  const stock = STOCK_MAP[alert.symbol];
                  const isAbove = alert.direction === "above";
                  return (
                    <tr
                      key={alert.id}
                      className="transition-colors hover:bg-surface-2/50"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/trade?symbol=${alert.symbol}`}
                          className="group inline-flex flex-col rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                        >
                          <span className="text-[13px] font-semibold leading-[18px] text-fg-primary group-hover:text-accent-text">
                            {alert.symbol}
                          </span>
                          <span className="text-[11px] leading-4 text-fg-muted">
                            {stock.name} · {stock.sector}
                          </span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <DirectionChip direction={alert.direction} />
                      </td>
                      <td className="num whitespace-nowrap px-4 py-3 text-right text-[13px] font-medium text-fg-primary">
                        {formatINR(alert.targetPaise)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex flex-col items-end">
                          <span
                            className={cn(
                              "num text-[13px] font-semibold leading-[18px]",
                              isAbove ? "text-profit" : "text-loss"
                            )}
                          >
                            {alert.triggeredPricePaise !== undefined
                              ? formatINR(alert.triggeredPricePaise)
                              : "—"}
                          </span>
                          <span className="num font-mono text-[11px] leading-4 text-fg-muted">
                            {alert.triggeredAt !== undefined
                              ? formatISTDateTime(alert.triggeredAt)
                              : "—"}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <DeleteAlertButton alert={alert} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
