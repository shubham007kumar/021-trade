"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StockChart } from "@/components/charts/StockChart";
import { OrderTicket } from "@/components/trade/OrderTicket";
import { OrdersTable } from "@/components/trade/OrdersTable";
import { isSymbolCode, type SymbolCode } from "@/lib/stocks";
import type { OrderSide } from "@/lib/store/portfolioStore";

function parseSymbol(raw: string | null): SymbolCode {
  const normalized = (raw ?? "").trim().toUpperCase();
  return isSymbolCode(normalized) ? normalized : "RELIANCE";
}

function parseSide(raw: string | null): OrderSide {
  const normalized = (raw ?? "").trim().toUpperCase();
  return normalized === "SELL" ? "SELL" : "BUY";
}

function TradeWorkspace({
  initialSymbol,
  initialSide,
}: {
  initialSymbol: SymbolCode;
  initialSide: OrderSide;
}) {
  const router = useRouter();
  const [symbol, setSymbol] = useState<SymbolCode>(initialSymbol);
  const [side, setSide] = useState<OrderSide>(initialSide);

  const handleSymbolChange = (nextSymbol: SymbolCode) => {
    setSymbol(nextSymbol);
    router.replace(`/trade?symbol=${nextSymbol}&side=${side}`, { scroll: false });
  };

  const handleSideChange = (nextSide: OrderSide) => {
    setSide(nextSide);
    router.replace(`/trade?symbol=${symbol}&side=${nextSide}`, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_356px]">
        <StockChart symbol={symbol} />
        <OrderTicket
          initialSymbol={symbol}
          initialSide={side}
          onSymbolChange={handleSymbolChange}
          onSideChange={handleSideChange}
        />
      </div>

      <OrdersTable limit={5} compact title="Recent Orders" />
    </div>
  );
}

function TradePageContent() {
  const searchParams = useSearchParams();
  const initialSymbol = parseSymbol(searchParams.get("symbol"));
  const initialSide = parseSide(searchParams.get("side"));

  return (
    <TradeWorkspace
      key={`${initialSymbol}-${initialSide}`}
      initialSymbol={initialSymbol}
      initialSide={initialSide}
    />
  );
}

function TradePageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_356px]">
        <div className="h-[468px] animate-pulse rounded-[8px] border border-border-subtle bg-surface-1" />
        <div className="h-[468px] animate-pulse rounded-[8px] border border-border-subtle bg-surface-1" />
      </div>
      <div className="h-44 animate-pulse rounded-[8px] border border-border-subtle bg-surface-1" />
    </div>
  );
}

export default function TradePage() {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-fg-primary">
          Trade
        </h1>
        <p className="text-[13px] leading-5 text-fg-muted">
          Live intraday charts with instant market order execution.
        </p>
      </div>

      <Suspense fallback={<TradePageSkeleton />}>
        <TradePageContent />
      </Suspense>
    </div>
  );
}
