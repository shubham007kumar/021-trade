import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS } from "@/lib/store/persistence";
import { watchlistStore } from "@/lib/store/watchlistStore";

describe("watchlistStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
    watchlistStore.reset();
  });

  it("starts with 2 default watchlists", () => {
    const snap = watchlistStore.getSnapshot();
    expect(snap.watchlists).toHaveLength(2);
    expect(snap.activeWatchlistId).toBe(snap.watchlists[0].id);
  });

  it("supports create, rename, and delete workflows including deleting to 0", () => {
    const invalid = watchlistStore.createWatchlist("   ");
    expect(invalid.ok).toBe(false);

    const created = watchlistStore.createWatchlist("Momentum");
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(watchlistStore.getSnapshot().activeWatchlistId).toBe(created.watchlist.id);

    const renamed = watchlistStore.renameWatchlist(created.watchlist.id, "Swing Ideas");
    expect(renamed.ok).toBe(true);
    expect(
      watchlistStore
        .getSnapshot()
        .watchlists.find((wl) => wl.id === created.watchlist.id)?.name
    ).toBe("Swing Ideas");

    for (const wl of [...watchlistStore.getSnapshot().watchlists]) {
      expect(watchlistStore.deleteWatchlist(wl.id).ok).toBe(true);
    }
    expect(watchlistStore.getSnapshot().watchlists).toHaveLength(0);
    expect(watchlistStore.getSnapshot().activeWatchlistId).toBe("");
  });

  it("adds (deduplicated), reorders, and removes stocks", () => {
    const wlId = watchlistStore.getSnapshot().activeWatchlistId;
    const initial = watchlistStore.getSnapshot().watchlists[0].symbols;

    // Duplicate add is ignored
    watchlistStore.addStock(wlId, initial[0]);
    expect(watchlistStore.getSnapshot().watchlists[0].symbols).toEqual(initial);

    // Add new symbol
    watchlistStore.addStock(wlId, "ITC");
    const withItc = watchlistStore.getSnapshot().watchlists[0].symbols;
    expect(withItc[withItc.length - 1]).toBe("ITC");

    // Reorder last to first
    watchlistStore.reorderStocks(wlId, withItc.length - 1, 0);
    expect(watchlistStore.getSnapshot().watchlists[0].symbols[0]).toBe("ITC");

    // Remove symbol
    watchlistStore.removeStock(wlId, "ITC");
    expect(watchlistStore.getSnapshot().watchlists[0].symbols).not.toContain("ITC");
  });

  it("recovers gracefully from corrupted or schema-invalid storage", () => {
    window.localStorage.setItem(STORAGE_KEYS.watchlists, "not-valid-json");
    watchlistStore.reloadFromStorage();
    expect(watchlistStore.getSnapshot().watchlists).toHaveLength(2);

    window.localStorage.setItem(
      STORAGE_KEYS.watchlists,
      JSON.stringify({ version: 1, updatedAt: Date.now(), data: { bad: true } })
    );
    watchlistStore.reloadFromStorage();
    expect(watchlistStore.getSnapshot().watchlists).toHaveLength(2);
  });
});
