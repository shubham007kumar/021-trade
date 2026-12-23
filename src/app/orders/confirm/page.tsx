"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { OrderConfirmation } from "@/components/trade/OrderConfirmation";

function OrderConfirmContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id") ?? "";
  return <OrderConfirmation orderId={orderId} />;
}

function OrderReceiptSkeleton() {
  return (
    <div className="mx-auto max-w-lg animate-pulse rounded-[8px] border border-border-subtle bg-surface-1 p-6">
      <div className="mx-auto h-10 w-10 rounded-full bg-surface-2" />
      <div className="mx-auto mt-3 h-4 w-28 rounded-[4px] bg-surface-2" />
      <div className="mx-auto mt-2 h-6 w-48 rounded-[4px] bg-surface-2" />
      <div className="mt-6 h-56 w-full rounded-[6px] bg-surface-2" />
    </div>
  );
}

export default function OrderConfirmPage() {
  return (
    <div className="py-2">
      <Suspense fallback={<OrderReceiptSkeleton />}>
        <OrderConfirmContent />
      </Suspense>
    </div>
  );
}
