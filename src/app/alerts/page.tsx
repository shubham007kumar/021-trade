import type { Metadata } from "next";
import { AlertForm } from "@/components/alerts/AlertForm";
import { AlertsList } from "@/components/alerts/AlertsList";

export const metadata: Metadata = {
  title: "Price Alerts — 021 Trade",
  description: "Configure and track real-time price crossing alerts across NSE stocks.",
};

export default function AlertsPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em] text-fg-primary">
          Price Alerts
        </h1>
        <p className="text-[13px] leading-5 text-fg-muted">
          Alerts run synchronously on every live feed tick and fire once per crossing.
        </p>
      </div>

      <AlertForm />
      <AlertsList />
    </div>
  );
}
