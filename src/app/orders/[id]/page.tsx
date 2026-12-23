import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderConfirmation } from "@/components/trade/OrderConfirmation";

export const metadata: Metadata = {
  title: "Order Receipt — 021 Trade",
  description: "Executed trade confirmation and updated portfolio balances.",
};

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

async function OrderReceiptLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderConfirmation orderId={decodeURIComponent(id)} />;
}

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="py-2">
      <Suspense fallback={<OrderReceiptSkeleton />}>
        <OrderReceiptLoader params={params} />
      </Suspense>
    </div>
  );
}
