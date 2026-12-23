import type { Metadata } from "next";
import { WatchlistWorkspace } from "@/components/watchlist/WatchlistWorkspace";

export const metadata: Metadata = {
  title: "Watchlists — 021 Trade",
  description:
    "Create, organize, and reorder live NSE equity watchlists with real-time prices and sparklines.",
};

export default function WatchlistsPage() {
  return <WatchlistWorkspace />;
}
