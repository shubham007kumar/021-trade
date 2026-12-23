"use client";

import { useEffect, type ReactNode } from "react";
import { marketFeed } from "@/lib/market/feed";
import { alertsStore } from "@/lib/store/alertsStore";
import { portfolioStore } from "@/lib/store/portfolioStore";
import { watchlistStore } from "@/lib/store/watchlistStore";

export function AppBootstrap({ children }: { children: ReactNode }) {
  useEffect(() => {
    watchlistStore.hydrate();
    portfolioStore.hydrate();
    alertsStore.hydrate();
    marketFeed.ensureStarted();
  }, []);

  return <>{children}</>;
}
